import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { HOUR_MS, GROUP_LIMIT, addRecord, emptyState, sanitizeRecord, takeBatch, destinationProblems, sendDue } from '../src/features/problem-log/model.js';
import { createProblemLogService } from '../src/features/problem-log/service.js';

const T0 = Date.parse('2026-12-20T10:00:00Z');

test('a record keeps only safe tokens and refuses free text', () => {
  assert.deepEqual(sanitizeRecord({ category: 'unlock', code: 'E_WRONG_KEY', version: '1.2.3' }, T0), { category: 'unlock', code: 'E_WRONG_KEY', version: '1.2.3', at: '2026-12-20T10:00:00.000Z' });
  assert.equal(sanitizeRecord({ category: 'unlock', code: 'C:\\Users\\tom\\file.txt' }, T0), null);
  assert.equal(sanitizeRecord({ category: 'Failed for tom@example.com', code: 'X' }, T0), null);
  assert.equal(sanitizeRecord({ category: 'sync', code: 'token ghp_abc' }, T0), null);
  assert.equal(sanitizeRecord({ category: 'sync', code: 'E1', version: 'secret build' }, T0).version, 'unknown');
});

test('repeats group with a count and first and last time, and the list stays bounded', () => {
  const state = emptyState();
  for (let i = 0; i < 3; i++) addRecord(state, sanitizeRecord({ category: 'sync', code: 'E1', version: '1.0.0' }, T0 + i * 1000));
  assert.equal(state.pending.length, 1); assert.equal(state.pending[0].count, 3);
  assert.equal(state.pending[0].last, new Date(T0 + 2000).toISOString());
  for (let i = 0; i < GROUP_LIMIT + 5; i++) addRecord(state, sanitizeRecord({ category: 'sync', code: `E${i + 10}`, version: '1.0.0' }, T0));
  assert.equal(state.pending.length, GROUP_LIMIT); assert.equal(state.dropped, 6);
});

test('a retry keeps the same batch id', () => {
  const state = emptyState(); addRecord(state, sanitizeRecord({ category: 'sync', code: 'E1' }, T0));
  const first = takeBatch(state, T0); addRecord(state, sanitizeRecord({ category: 'sync', code: 'E2' }, T0));
  assert.equal(takeBatch(state, T0 + HOUR_MS).id, first.id);
});

test('any change of account, repository, owner, name, visibility or access pauses sending', () => {
  const saved = { account: { id: 1 }, destination: { repoId: 9, ownerId: 1, fullName: 'me/log' } };
  const good = { id: 9, ownerId: 1, fullName: 'me/log', private: true, push: true };
  assert.deepEqual(destinationProblems(saved, { id: 1 }, good), []);
  assert.deepEqual(destinationProblems(saved, { id: 2 }, good), ['account-changed']);
  assert.deepEqual(destinationProblems(saved, { id: 1 }, { ...good, private: false }), ['public']);
  assert.deepEqual(destinationProblems(saved, { id: 1 }, { ...good, fullName: 'me/renamed' }), ['renamed']);
  assert.deepEqual(destinationProblems(saved, { id: 1 }, { ...good, push: false }), ['no-write']);
  assert.deepEqual(destinationProblems(saved, { id: 1 }, null), ['unavailable']);
  assert.deepEqual(destinationProblems(saved, null, good), ['signed-out']);
});

test('automatic sends wait for the hour and never run while paused or switched off', () => {
  const state = { ...emptyState(), destination: { repoId: 9 }, automatic: true, nextAllowed: T0 + HOUR_MS };
  addRecord(state, sanitizeRecord({ category: 'sync', code: 'E1' }, T0));
  assert.equal(sendDue(state, T0), false); assert.equal(sendDue(state, T0 + HOUR_MS), true);
  assert.equal(sendDue(state, T0, { manual: true }), true);
  assert.equal(sendDue({ ...state, paused: 'public' }, T0 + HOUR_MS, { manual: true }), false);
  assert.equal(sendDue({ ...state, automatic: false }, T0 + HOUR_MS), false);
});

function fakeGitHub({ accountId = 1, repo = { id: 9, owner: { id: 1, login: 'me' }, full_name: 'me/log', private: true, permissions: { push: true } }, dropAnswer = false } = {}) {
  const files = new Map(); const calls = [];
  let lose = dropAnswer;
  const run = async args => {
    calls.push(args.join(' '));
    const [, ...rest] = args;
    if (rest[0] === 'user') return { code: 0, stdout: JSON.stringify({ id: accountId, login: 'me' }) };
    if (rest[0] === '-X' && rest[1] === 'POST') return { code: 0, stdout: JSON.stringify({ id: repo.id }) };
    if (rest[0] === '-X' && rest[1] === 'PUT') {
      const content = rest.find(item => item.startsWith('content=')).slice(8); files.set(rest[2], content);
      if (lose) { lose = false; return { code: 1, stdout: '' }; }
      return { code: 0, stdout: '{}' };
    }
    if (rest[0].startsWith('repositories/') && rest[0].includes('/contents/')) return files.has(rest[0]) ? { code: 0, stdout: JSON.stringify({ content: files.get(rest[0]) }) } : { code: 1, stdout: '' };
    if (rest[0].startsWith('repositories/') || rest[0].startsWith('repos/')) return { code: 0, stdout: JSON.stringify(repo) };
    return { code: 1, stdout: '' };
  };
  return { run, files, calls };
}
const signIn = { status: async () => ({}), start: async () => ({}), cancel: async () => ({}), open: async () => ({}), close() {} };

test('a private repository is created and a send is read back before it counts, once per hour', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'plog-')); let clock = T0; const gh = fakeGitHub();
  const service = createProblemLogService({ dataDirectory: dir, run: gh.run, signIn, now: () => clock, appVersion: '1.0.0' });
  await service.createRepository({ name: 'problem-log' });
  assert.ok(gh.calls.some(call => call.includes('private=true')));
  await service.setAutomatic({ enabled: true });
  await service.record({ category: 'sync', code: 'E1' }); await service.record({ category: 'sync', code: 'E1' });
  const after = await service.tick();
  assert.equal(gh.files.size, 1); assert.ok(after.lastConfirmed); assert.equal(after.queued, 0);
  const written = Buffer.from([...gh.files.values()][0], 'base64').toString('utf8');
  assert.doesNotMatch(written, /Users|ghp_|@/); assert.match(written, /"count": 2/);
  await service.record({ category: 'sync', code: 'E2' }); clock += 60000; await service.tick();
  assert.equal(gh.files.size, 1, 'second send waits for the hour');
  clock = T0 + HOUR_MS + 1; await service.tick(); assert.equal(gh.files.size, 2);
  await fs.rm(dir, { recursive: true, force: true });
});

test('a lost answer is found on read-back after a restart and is not sent twice', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'plog-')); const gh = fakeGitHub({ dropAnswer: true });
  let service = createProblemLogService({ dataDirectory: dir, run: gh.run, signIn, now: () => T0 });
  await service.useRepository({ fullName: 'me/log' }); await service.record({ category: 'sync', code: 'E1' });
  const failed = await service.retry(); assert.equal(failed.lastConfirmed, null); assert.ok(failed.inflight);
  service = createProblemLogService({ dataDirectory: dir, run: gh.run, signIn, now: () => T0 + 1 });
  const done = await service.retry();
  assert.ok(done.lastConfirmed); assert.equal(gh.files.size, 1);
  assert.equal(gh.calls.filter(call => call.includes('-X PUT')).length, 1);
  await fs.rm(dir, { recursive: true, force: true });
});

test('a changed account or a public repository stops the send before anything is written', async () => {
  for (const options of [{ accountId: 2 }, { repo: { id: 9, owner: { id: 1, login: 'me' }, full_name: 'me/log', private: false, permissions: { push: true } } }]) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'plog-')); const good = fakeGitHub();
    let service = createProblemLogService({ dataDirectory: dir, run: good.run, signIn, now: () => T0 });
    await service.useRepository({ fullName: 'me/log' }); await service.record({ category: 'sync', code: 'E1' });
    const bad = fakeGitHub(options);
    service = createProblemLogService({ dataDirectory: dir, run: bad.run, signIn, now: () => T0 });
    const result = await service.retry();
    assert.ok(result.paused); assert.equal(bad.files.size, 0); assert.equal(bad.calls.filter(call => call.includes('-X PUT')).length, 0);
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('a public or someone else\'s repository cannot be chosen', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'plog-'));
  const pub = createProblemLogService({ dataDirectory: dir, run: fakeGitHub({ repo: { id: 9, owner: { id: 1 }, full_name: 'me/log', private: false, permissions: { push: true } } }).run, signIn });
  await assert.rejects(pub.useRepository({ fullName: 'me/log' }), /public/);
  const other = createProblemLogService({ dataDirectory: dir, run: fakeGitHub({ repo: { id: 9, owner: { id: 5 }, full_name: 'x/log', private: true, permissions: { push: true } } }).run, signIn });
  await assert.rejects(other.useRepository({ fullName: 'x/log' }), /another account/);
  await assert.rejects(other.clear({}), /Confirm/);
  await fs.rm(dir, { recursive: true, force: true });
});

test('the problem log is wired as a desktop request, a page in the You area and explains its greyed-out buttons', async () => {
  const { PROBLEM_LOG_ACTIONS } = await import('../src/main/problem-log-host.js');
  for (const action of ['createRepository', 'useRepository', 'setAutomatic', 'pause', 'resume', 'clear', 'retry', 'signInStart']) assert.ok(PROBLEM_LOG_ACTIONS.includes(action));
  const validation = await fs.readFile('src/main/validation.js', 'utf8'); assert.match(validation, /'problem-log':\[\.\.\.PROBLEM_LOG_ACTIONS\]/);
  const navigation = await fs.readFile('src/renderer/features/shell/navigation.js', 'utf8'); assert.match(navigation, /settings:\[[^\]]*'problem-log'/);
  const page = await fs.readFile('src/renderer/features/problem-log/index.js', 'utf8');
  for (const name of ['sendButton', 'pauseButton', 'clearButton', 'autoSwitch']) assert.match(page, new RegExp(`${name}\\.dataset\\.disabledReason =`));
  const app = await fs.readFile('src/renderer/app.js', 'utf8');
  assert.match(app, /featureRequest\('problem-log','record',\{category:'app-error',code\}\)/);
  assert.doesNotMatch(app, /featureRequest\('problem-log','record',\{[^}]*message/);
});
