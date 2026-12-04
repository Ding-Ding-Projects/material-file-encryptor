// The app's own view of the Status Hub: what this app registered, what the Hub accepted, and the evidence for each claim.
// Two halves:
//   buildRegistration() composes the session fields a project registers (repository, default branch, release channel,
//   checks with their real verdicts, and a stable link) in the shape the Hub client already sends.
//   describeHubView() turns the client's status and its accepted() record into claims, each with an emoji-bearing state
//   and its evidence (source, time, detail, link). Nothing here is intent: a claim the Hub never accepted is shown as
//   not seen, never as done.

export const STATE_EMOJI = Object.freeze({ verified: '✅', running: '🏃', waiting: '⏳', blocked: '🧱', failed: '❌', unseen: '❔', degraded: '⚠️' });
const VERDICT_TO_EVIDENCE = Object.freeze({ passed: 'verified', failed: 'failed', running: 'running', pending: 'pending' });
const CHANNELS = new Set(['stable', 'beta', 'nightly', 'none']);
const httpsUrl = value => { try { const url = new URL(String(value)); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; } };

/**
 * The registration a project sends. Checks keep their real verdict (passed, failed, running, pending); a check without a
 * link to its evidence is left out rather than shown as passed on trust.
 */
export function buildRegistration({ title, repository, defaultBranch, channel, link, checks = [], machine } = {}) {
  if (typeof repository !== 'string' || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) throw new Error('A registration needs an owner/name repository.');
  if (typeof defaultBranch !== 'string' || !defaultBranch.trim()) throw new Error('A registration needs the default branch.');
  if (!CHANNELS.has(channel)) throw new Error('A registration needs a release channel: stable, beta, nightly or none.');
  const stable = httpsUrl(link);
  if (!stable) throw new Error('A registration needs a stable HTTPS link.');
  const evidence = [{ id: 'registration-link', label: `Repository ${repository}`, url: stable, state: 'verified' }];
  for (const check of Array.isArray(checks) ? checks : []) {
    const url = httpsUrl(check?.url), state = VERDICT_TO_EVIDENCE[check?.verdict];
    if (!url || !state || typeof check?.name !== 'string' || !check.name.trim()) continue;
    evidence.push({ id: `check-${check.name.toLowerCase().replace(/[^a-z0-9._:-]+/g, '-').slice(0, 50)}`, label: `Check ${check.name.trim()}`, url, state });
  }
  return {
    ...(title ? { title: String(title) } : {}), repository, branch: defaultBranch.trim(),
    summary: `Release channel: ${channel}. Default branch: ${defaultBranch.trim()}.`,
    verifiedBaseline: `channel=${channel}`, evidence: evidence.slice(0, 8), ...(machine ? { machine: String(machine) } : {}),
  };
}

const evidenceState = state => ({ verified: 'verified', failed: 'failed', running: 'running', pending: 'waiting' }[state] || 'waiting');
const claim = (id, label, value, state, evidence) => ({ id, label, value, state, emoji: STATE_EMOJI[state], evidence });

/**
 * @param status the client's status() (degraded, lastSuccessAt, lastError)
 * @param accepted the client's accepted() record
 * @param configured false when no client exists in this process
 */
export function describeHubView({ status = null, accepted = null, configured = true, hubUrl = '', now = Date.now() } = {}) {
  const observed = new Date(now).toISOString();
  if (!configured || !status) {
    return { overall: { state: 'unseen', emoji: STATE_EMOJI.unseen, code: 'CLIENT_NOT_CONFIGURED' }, observedAt: observed, claims: [
      claim('connection', 'Connection', 'Not configured', 'unseen', { source: 'This app', at: observed, detail: 'No Status Hub client runs in this process, so the Hub has seen nothing from it.', url: '' }),
    ] };
  }
  const hubLink = httpsUrl(hubUrl);
  const claims = [];
  const degraded = status.degraded === true;
  claims.push(claim('connection', 'Connection', degraded ? 'Not reaching the Hub' : (accepted?.accepted ? 'Accepted by the Hub' : 'Not accepted yet'),
    degraded ? 'degraded' : accepted?.accepted ? 'verified' : 'waiting',
    { source: 'Hub answer', at: accepted?.at || status.lastSuccessAt || '', detail: degraded ? `Last error: ${String(status.lastError || 'unknown').slice(0, 200)}` : accepted?.accepted ? `HTTP ${accepted.httpStatus} for the last session update.` : 'No session update has been accepted yet.', url: hubLink }));
  const session = accepted?.accepted ? accepted.session || {} : null;
  const seen = (id, label, value, detail) => claims.push(claim(id, label, value || 'Not seen by the Hub', value ? 'verified' : 'unseen',
    { source: value ? 'Accepted session update' : 'This app', at: value ? accepted.at : '', detail: value ? detail : 'The Hub has not accepted this field from the app.', url: '' }));
  seen('repository', 'Repository', session?.repository, 'Sent as the session repository and accepted.');
  seen('branch', 'Default branch', session?.branch, 'Sent as the session branch and accepted.');
  const channel = /channel=([a-z]+)/.exec(session?.verifiedBaseline || '')?.[1] || '';
  seen('channel', 'Release channel', channel, 'Sent in the verified baseline and accepted.');
  const evidence = Array.isArray(session?.evidence) ? session.evidence : [];
  const link = evidence.find(item => item.id === 'registration-link');
  claims.push(claim('link', 'Stable link', link ? link.url : 'Not seen by the Hub', link ? 'verified' : 'unseen', { source: link ? 'Accepted session update' : 'This app', at: link ? accepted.at : '', detail: link ? link.label : 'No registration link was accepted.', url: link?.url || '' }));
  for (const item of evidence.filter(entry => entry.id !== 'registration-link')) {
    const state = evidenceState(item.state);
    claims.push(claim(item.id, item.label, { verified: 'Passed', failed: 'Failed', running: 'Running', waiting: 'Pending' }[state], state, { source: 'Accepted session update', at: accepted.at, detail: `Reported as ${item.state}.`, url: item.url }));
  }
  if (session?.status) {
    const map = { running: 'running', waiting: 'waiting', blocked: 'blocked', landed: 'verified', failed: 'failed' };
    claims.push(claim('session', 'Session state', session.status, map[session.status] || 'waiting', { source: 'Accepted session update', at: accepted.at, detail: session.summary ? String(session.summary).slice(0, 300) : '', url: '' }));
  }
  claims.push(claim('inbox', 'Reply inbox', accepted?.inboxReadAt ? 'Read' : 'Not read yet', accepted?.inboxReadAt ? 'verified' : 'waiting',
    { source: 'Inbox poll', at: accepted?.inboxReadAt || '', detail: accepted?.inboxReadAt ? 'An answer counts as delivered only after a poll reads it from the inbox.' : 'No inbox poll has succeeded yet, so no answer can be counted as delivered.', url: '' }));
  const worst = ['failed', 'degraded', 'blocked', 'unseen', 'running', 'waiting', 'verified'].find(state => claims.some(item => item.state === state)) || 'unseen';
  return { overall: { state: worst, emoji: STATE_EMOJI[worst], code: degraded ? 'DEGRADED' : 'OK' }, observedAt: observed, claims };
}

/** The snapshot the Status page draws, read from a live client. Only the allowlisted projection crosses to the page. */
export function hubSnapshot(client, { hubUrl = '', now = Date.now() } = {}) {
  if (!client || typeof client.status !== 'function') return describeHubView({ configured: false, now });
  return describeHubView({ status: client.status(), accepted: typeof client.accepted === 'function' ? client.accepted() : null, hubUrl, now });
}
