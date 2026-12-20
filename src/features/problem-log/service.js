import fs from 'node:fs/promises';
import path from 'node:path';
import { acknowledge, addRecord, batchDocument, destinationProblems, emptyState, nextAttempt, preview, recordFailure, sanitizeRecord, sendDue, takeBatch } from './model.js';

const NAME = /^[A-Za-z0-9._-]{1,100}$/;
const FULL_NAME = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

function parseJson(text) { try { return JSON.parse(text); } catch { return null; } }
function repositoryView(data) {
  if (!data || !Number.isInteger(data.id) || !Number.isInteger(data.owner?.id)) return null;
  return { id: data.id, ownerId: data.owner.id, ownerLogin: String(data.owner.login || ''), fullName: String(data.full_name || ''), private: data.private === true, push: data.permissions?.push === true };
}

/**
 * The private problem log. Records wait in a bounded local queue that survives restarts. At most one automatic send
 * runs per hour, only to a private repository the person created or verified, and only after the signed-in account,
 * the repository identity, its private visibility and write access all match what was chosen. A send writes one file
 * named after the batch id and reads it back before the batch counts as sent, so a lost answer never sends twice.
 * A failed send never produces another record about itself.
 */
export function createProblemLogService({ dataDirectory, run, signIn, now = Date.now, emit = () => {}, appVersion = 'unknown' }) {
  const directory = path.join(dataDirectory, 'problem-log');
  const file = path.join(directory, 'state.json');
  let state = null, sending = null, timer = null;

  async function load() {
    if (state) return state;
    const saved = parseJson(await fs.readFile(file, 'utf8').catch(() => ''));
    state = { ...emptyState(), ...(saved?.version === 1 ? saved : {}) };
    if (!Array.isArray(state.pending)) state.pending = [];
    return state;
  }
  async function save() {
    await fs.mkdir(directory, { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(state), 'utf8');
    await fs.rename(temporary, file);
  }
  async function api(args) {
    const result = await run(['api', ...args], { timeoutMs: 60000 });
    return { ok: result.code === 0, data: parseJson(result.stdout), status: result.code };
  }
  async function account() {
    const result = await api(['user']);
    return result.ok && Number.isInteger(result.data?.id) ? { id: result.data.id, login: String(result.data.login || '') } : null;
  }
  function view() {
    return { automatic: state.automatic, account: state.account, destination: state.destination, paused: state.paused,
      queued: state.pending.reduce((sum, group) => sum + group.count, 0) + state.dropped, groups: state.pending.length,
      inflight: state.inflight ? { id: state.inflight.id, createdAt: state.inflight.createdAt } : null,
      preview: preview(state), lastConfirmed: state.lastConfirmed, nextAttempt: nextAttempt(state) || null, failures: state.failures, sending: Boolean(sending) };
  }
  async function changed() { await save(); const snapshot = view(); emit({ type: 'state', state: snapshot }); return snapshot; }

  async function chooseDestination(repository, who) {
    if (!repository) throw new Error('The repository could not be read.');
    if (!repository.private) throw new Error('That repository is public. Choose or create a private repository.');
    if (repository.ownerId !== who.id) throw new Error('That repository belongs to another account. Choose one you own.');
    if (!repository.push) throw new Error('This account cannot write to that repository.');
    state.account = who;
    state.destination = { repoId: repository.id, ownerId: repository.ownerId, ownerLogin: repository.ownerLogin, fullName: repository.fullName };
    state.paused = null; state.automatic = false;
    return changed();
  }

  async function sendNow({ manual = false } = {}) {
    await load();
    if (sending) return sending;
    if (!sendDue(state, now(), { manual })) return view();
    sending = (async () => {
      const who = await account();
      const repoResult = who ? await api([`repositories/${state.destination.repoId}`]) : { ok: false };
      const problems = destinationProblems(state, who, repoResult.ok ? repositoryView(repoResult.data) : null);
      if (problems.length) { state.paused = problems[0]; recordFailure(state, now()); return changed(); }
      const batch = takeBatch(state, now()); await save();
      const target = `repositories/${state.destination.repoId}/contents/batches/${batch.id}.json`;
      const expected = batchDocument(batch);
      const readBack = async () => { const found = await api([target]); return found.ok && typeof found.data?.content === 'string' && Buffer.from(found.data.content, 'base64').toString('utf8') === expected; };
      if (!(await readBack())) {
        const written = await api(['-X', 'PUT', target, '-f', `message=Add problem batch ${batch.id}`, '-f', `content=${Buffer.from(expected, 'utf8').toString('base64')}`]);
        if (!written.ok || !(await readBack())) { recordFailure(state, now()); return changed(); }
      }
      acknowledge(state, batch.id, now());
      return changed();
    })().finally(() => { sending = null; });
    return sending;
  }

  return {
    async record(input) {
      await load();
      const record = sanitizeRecord({ version: appVersion, ...input }, now());
      if (!record) return view();
      addRecord(state, record); await save();
      return view();
    },
    async status() { await load(); return view(); },
    async createRepository({ name }) {
      await load();
      if (typeof name !== 'string' || !NAME.test(name)) throw new Error('Use letters, numbers, dots, dashes or underscores for the name.');
      const who = await account(); if (!who) throw new Error('Sign in to GitHub first.');
      const created = await api(['-X', 'POST', 'user/repos', '-f', `name=${name}`, '-F', 'private=true', '-F', 'auto_init=true', '-f', 'description=Private problem log']);
      if (!created.ok) throw new Error('GitHub did not create the repository. A repository with that name may already exist.');
      const check = await api([`repositories/${created.data?.id}`]);
      return chooseDestination(check.ok ? repositoryView(check.data) : null, who);
    },
    async useRepository({ fullName }) {
      await load();
      if (typeof fullName !== 'string' || !FULL_NAME.test(fullName)) throw new Error('Enter the repository as owner/name.');
      const who = await account(); if (!who) throw new Error('Sign in to GitHub first.');
      const found = await api([`repos/${fullName}`]);
      return chooseDestination(found.ok ? repositoryView(found.data) : null, who);
    },
    async setAutomatic({ enabled }) { await load(); if (enabled && !state.destination) throw new Error('Choose a private repository first.'); state.automatic = enabled === true; return changed(); },
    async pause() { await load(); state.paused = 'paused-by-you'; return changed(); },
    async resume() { await load(); state.paused = null; state.retryAt = 0; return changed(); },
    async clear({ confirmed }) { await load(); if (confirmed !== true) throw new Error('Confirm before clearing the queue.'); state.pending = []; state.dropped = 0; state.inflight = null; return changed(); },
    async forget({ confirmed }) { await load(); if (confirmed !== true) throw new Error('Confirm before removing the destination.'); state.destination = null; state.account = null; state.automatic = false; state.paused = null; return changed(); },
    retry: () => sendNow({ manual: true }),
    tick: () => sendNow({ manual: false }),
    signInStatus: () => signIn.status(), signInStart: () => signIn.start(), signInCancel: () => signIn.cancel(), signInOpen: () => signIn.open(),
    start(intervalMs = 5 * 60 * 1000) { if (!timer) { timer = setInterval(() => { void sendNow().catch(() => {}); }, intervalMs); timer.unref?.(); } },
    close() { if (timer) clearInterval(timer); timer = null; signIn.close?.(); },
    get pending() { return (sending ? 1 : 0) + (signIn.pending ? 1 : 0); }
  };
}
