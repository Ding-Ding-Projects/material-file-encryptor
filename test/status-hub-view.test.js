import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRegistration, describeHubView, hubSnapshot, STATE_EMOJI } from '../src/status-hub/hub-view.mjs';
import { StatusHubClient, clampSession } from '../src/status-hub/status-hub-client.mjs';
import { resetGuardCache } from '../src/status-hub/private-emission.mjs';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A stand-in for the canonical emission guard, so the client's real send path runs in this test.
const guardDir = mkdtempSync(join(tmpdir(), 'hub-guard-'));
writeFileSync(join(guardDir, 'guard.mjs'), "export const PRIVATE_ASSISTANT_IDENTITY = 'test-agent'; export function vocabularyPassword() { return 'test'; } export function assertPrivateEmission() {}");
process.env.STATUS_HUB_PRIVATE_EMISSION_GUARD = join(guardDir, 'guard.mjs'); resetGuardCache();
import { statusCards, formatEvidenceTime, STATUS_COMMANDS } from '../src/renderer/features/status/index.js';
import { STATUS_COPY } from '../src/renderer/features/status/copy.js';

const REG = { title: 'Material File Encryptor', repository: 'Ding-Ding-Projects/material-file-encryptor', defaultBranch: 'main', channel: 'stable', link: 'https://github.com/Ding-Ding-Projects/material-file-encryptor',
  checks: [{ name: 'Unit tests', verdict: 'passed', url: 'https://github.com/x/y/actions/runs/1' }, { name: 'Lint', verdict: 'failed', url: 'https://github.com/x/y/actions/runs/2' }, { name: 'No link', verdict: 'passed' }, { name: 'Bad', verdict: 'maybe', url: 'https://x.test/' }] };

test('a registration carries repository, default branch, release channel, real check verdicts and a stable link', () => {
  const session = buildRegistration(REG);
  assert.equal(session.repository, REG.repository); assert.equal(session.branch, 'main'); assert.equal(session.verifiedBaseline, 'channel=stable');
  assert.deepEqual(session.evidence.map(item => [item.label, item.state]), [['Repository Ding-Ding-Projects/material-file-encryptor', 'verified'], ['Check Unit tests', 'verified'], ['Check Lint', 'failed']]);
  const warnings = []; clampSession(session, warnings); assert.deepEqual(warnings, [], 'the Hub client accepts it unchanged');
  for (const bad of [{ ...REG, repository: 'nope' }, { ...REG, defaultBranch: '' }, { ...REG, channel: 'canary' }, { ...REG, link: 'http://x' }]) assert.throws(() => buildRegistration(bad));
});

test('nothing accepted means every field is shown as not seen, never as done', () => {
  const view = describeHubView({ status: { degraded: false }, accepted: { accepted: false } });
  const by = Object.fromEntries(view.claims.map(item => [item.id, item]));
  assert.equal(by.connection.state, 'waiting'); assert.equal(by.repository.state, 'unseen'); assert.equal(by.repository.emoji, STATE_EMOJI.unseen);
  assert.equal(by.inbox.state, 'waiting'); assert.equal(view.overall.state, 'unseen');
  assert.equal(describeHubView({ configured: false }).overall.code, 'CLIENT_NOT_CONFIGURED');
});

test('accepted fields become verified claims with their evidence, failed checks stay failed, and degradation is said', () => {
  const session = { ...buildRegistration(REG), status: 'running', worktreeCount: 2 };
  const view = describeHubView({ status: { degraded: false }, accepted: { accepted: true, at: '2026-12-04T10:00:00.000Z', httpStatus: 200, inboxReadAt: '2026-12-04T10:00:05.000Z', session }, hubUrl: 'https://uh.example' });
  const by = Object.fromEntries(view.claims.map(item => [item.id, item]));
  assert.equal(by.repository.state, 'verified'); assert.equal(by.repository.evidence.at, '2026-12-04T10:00:00.000Z');
  assert.equal(by.channel.value, 'stable'); assert.equal(by.link.evidence.url, REG.link);
  assert.equal(by['check-lint'].state, 'failed'); assert.equal(by['check-lint'].emoji, '❌'); assert.equal(by['check-unit-tests'].state, 'verified');
  assert.equal(by.session.state, 'running'); assert.equal(by.inbox.state, 'verified');
  assert.equal(view.overall.state, 'failed');
  const down = describeHubView({ status: { degraded: true, lastError: 'timeout' }, accepted: { accepted: true, at: 'x', httpStatus: 200, session } });
  assert.equal(down.claims[0].state, 'degraded'); assert.match(down.claims[0].evidence.detail, /timeout/);
});

test('the client records what the Hub accepted, without worktree paths, and only after a successful answer', async () => {
  const answers = [500, 500, 500, 200];
  const fetchImpl = async () => new Response('{}', { status: answers.length ? answers.shift() : 200 });
  const client = new StatusHubClient({ baseUrl: 'https://hub.example', ingestToken: 't'.repeat(32), sessionId: 'mfe-test', fetchImpl, sleep: async () => {}, heartbeatMs: 0, exitHooks: false, maxSendAttempts: 3 });
  assert.equal(client.accepted().accepted, false);
  const first = await client.update({ ...buildRegistration(REG), worktrees: [{ path: 'C:\\secret\\path', branch: 'main', commit: 'a'.repeat(40) }] });
  assert.equal(first.ok, false); assert.equal(client.accepted().accepted, false, 'a refused update is never shown as accepted');
  client.close();
  const ok = new StatusHubClient({ baseUrl: 'https://hub.example', ingestToken: 't'.repeat(32), sessionId: 'mfe-test-2', fetchImpl: async () => new Response('{}', { status: 200 }), sleep: async () => {}, heartbeatMs: 0, exitHooks: false });
  const result = await ok.update({ ...buildRegistration(REG), worktrees: [{ path: 'C:\\secret\\path', branch: 'main', commit: 'a'.repeat(40) }] });
  assert.equal(result.ok, true, result.error);
  {
    const accepted = ok.accepted();
    assert.equal(accepted.accepted, true); assert.equal(accepted.httpStatus, 200);
    assert.equal(JSON.stringify(accepted).includes('secret'), false); assert.equal(accepted.session.repository, REG.repository);
    assert.equal(hubSnapshot(ok).claims.find(item => item.id === 'repository').state, 'verified');
  }
  ok.close();
  assert.equal(hubSnapshot(null).overall.code, 'CLIENT_NOT_CONFIGURED');
});

test('the page cards keep every claim, localize labels and drop links that are not HTTPS', () => {
  const text = key => STATUS_COPY[key]?.[1] ?? key;
  const view = describeHubView({ status: { degraded: false }, accepted: { accepted: true, at: '2026-12-04T10:00:00.000Z', httpStatus: 200, session: buildRegistration(REG) } });
  view.claims.push({ id: 'x', label: 'X', state: 'verified', emoji: '✅', value: 'v', evidence: { url: 'javascript:alert(1)' } });
  const cards = statusCards(view, text);
  assert.equal(cards.cards.length, view.claims.length);
  assert.equal(cards.cards.find(card => card.id === 'repository').label, '儲存庫');
  assert.equal(cards.cards.find(card => card.id === 'x').url, '');
  assert.equal(statusCards(null, text).cards.length, 0);
  assert.match(formatEvidenceTime('2026-12-04T10:00:00Z'), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/); assert.equal(formatEvidenceTime(''), '');
  assert.equal(STATUS_COMMANDS.length, 2);
});
