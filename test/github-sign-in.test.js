import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import { createGithubSignIn, dispatchGithubSignIn, githubToolEnvironment, parseGithubStatus, GITHUB_DEVICE_PAGE, GITHUB_SIGN_IN_METHODS } from '../src/main/split-storage/github-sign-in.js';
import { validateAppearanceRequest } from '../src/main/drive-appearance/ipc.js';
import { validateRequest } from '../src/main/validation.js';

const read = relative => fs.readFileSync(new URL('../' + relative, import.meta.url), 'utf8');
const SIGNED_IN = "github.com\n  Logged in to github.com account example-user (keyring)\n  - Token: gho_****\n  - Token scopes: 'gist', 'repo'\n";
const PROMPT = `! First copy your one-time code: ABCD-1234\nOpen this URL to continue in your web browser: ${GITHUB_DEVICE_PAGE}\n`;
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
/** A fake tool: each spawn is recorded and answered by hand. */
function harness({ tool = 'C:\\tools\\gh.exe', ...options } = {}) {
  const calls = [], opened = [];
  const service = createGithubSignIn({
    resolveTool: async () => { if (!tool) throw Error('missing'); return tool; }, openPage: async url => opened.push(url), env: { PATH: 'x', GH_TOKEN: 'hidden', GitHub_Token: 'hidden' },
    spawnProcess: (file, args, opts) => { const child = new EventEmitter(); child.stdout = new EventEmitter(); child.stderr = new EventEmitter(); child.killed = false; child.kill = () => { child.killed = true; }; calls.push({ file, args, opts, child, say: text => child.stderr.emit('data', Buffer.from(text)), close: code => child.emit('close', code) }); return child; }, ...options });
  return { service, calls, opened };
}
async function answered(promise, calls, index, text, code) { while (!calls[index]) await tick(); if (text) calls[index].say(text); calls[index].close(code); return promise; }

test('the status names the account and whether it may write release files, and never the token', () => {
  assert.deepEqual(parseGithubStatus(SIGNED_IN), { account: 'example-user', canUpload: true });
  assert.deepEqual(parseGithubStatus(SIGNED_IN.replace(", 'repo'", '')), { account: 'example-user', canUpload: false });
  assert.deepEqual(parseGithubStatus('Logged in to github.com account example-user (keyring)\n'), { account: 'example-user', canUpload: null });
  assert.deepEqual(parseGithubStatus('You are not logged into any GitHub hosts.'), { account: null, canUpload: null });
});

test('tokens in the environment are not passed to the tool', () => {
  const env = githubToolEnvironment({ PATH: 'x', GH_TOKEN: 'a', github_token: 'b', GH_ENTERPRISE_TOKEN: 'c' });
  assert.deepEqual(Object.keys(env).sort(), ['GH_NO_UPDATE_NOTIFIER', 'GH_PROMPT_DISABLED', 'NO_COLOR', 'PATH']);
});

test('a full sign-in shows the code, opens only the fixed page, and ends with the account', async () => {
  const { service, calls, opened } = harness();
  assert.equal((await service.start()).state, 'starting');
  assert.deepEqual(calls[0].args, ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', '--skip-ssh-key', '--scopes', 'repo,read:org']);
  assert.equal(calls[0].opts.shell, false); assert.equal('GH_TOKEN' in calls[0].opts.env, false);
  calls[0].say(PROMPT.slice(0, 20)); calls[0].say(PROMPT.slice(20));
  const waiting = await service.status();
  assert.equal(waiting.state, 'waiting'); assert.equal(waiting.code, 'ABCD-1234');
  await service.open(); assert.deepEqual(opened, [GITHUB_DEVICE_PAGE]);
  calls[0].close(0); while (!calls[1]) await tick(); calls[1].say(SIGNED_IN); calls[1].close(0); await tick(); await tick();
  const done = await answered(service.status(), calls, 2, SIGNED_IN, 0);
  assert.deepEqual([done.state, done.account, done.canUpload, done.code], ['signed-in', 'example-user', true, null]);
  assert.doesNotMatch(JSON.stringify(done), /gho_/);
});

test('a code beside any other address is never shown', async () => {
  const { service, calls } = harness(); await service.start();
  calls[0].say('! First copy your one-time code: ABCD-1234\nOpen this URL: https://example.invalid/login/device\n');
  assert.equal((await service.status()).code, null); await assert.rejects(service.open(), /no sign-in waiting/);
  service.close();
});

test('cancel stops the tool, and a late answer changes nothing', async () => {
  const { service, calls } = harness(); await service.start(); calls[0].say(PROMPT);
  assert.equal(service.cancel().state, 'cancelled'); assert.equal(calls[0].child.killed, true); assert.equal(service.pending, false);
  calls[0].close(0); await tick(); assert.equal(calls.length, 1);
});

test('a second start does not open a second sign-in', async () => {
  const { service, calls } = harness(); await service.start(); await service.start(); assert.equal(calls.length, 1); service.close();
});

test('a failed sign-in, a missing tool and a refused account are told apart', async () => {
  const failed = harness(); await failed.service.start(); failed.calls[0].close(1); await tick(); await tick();
  const after = answered(failed.service.status(), failed.calls, 1, 'You are not logged into any GitHub hosts.', 1);
  assert.equal((await after).state, 'signed-out');
  const missing = harness({ tool: null }); assert.deepEqual([(await missing.service.status()).state, (await missing.service.start()).reason], ['unavailable', 'tool-missing']);
  const refused = harness(); assert.equal((await answered(refused.service.status(), refused.calls, 0, SIGNED_IN, 1)).reason, 'not-accepted');
});

test('the four methods are dispatched, validated as empty and offered by the preload', async () => {
  const { service } = harness({ tool: null });
  for (const method of GITHUB_SIGN_IN_METHODS) {
    assert.match(read('src/main/preload.cjs'), new RegExp(`${method}: \\(\\) => invoke\\('${method}'\\)`));
    assert.deepEqual(validateRequest(method, {}), {}); assert.throws(() => validateRequest(method, { extra: 1 }));
    if (method !== 'githubSignInOpen') assert.ok((await dispatchGithubSignIn(service, method)).state);
  }
});

test('a drive folder request allows exactly storage, cache and parts', () => {
  const id = { sessionId: 'main' };
  assert.deepEqual(validateAppearanceRequest('openStorageFolder', { ...id, which: 'parts' }), { ...id, which: 'parts' });
  assert.deepEqual(validateAppearanceRequest('openStorageFolder', { ...id, which: 'cache' }), { ...id, which: 'cache' });
  assert.deepEqual(validateAppearanceRequest('openStorageFolder', { ...id, which: 'storage' }), id);
  for (const which of ['..', 'parts/..', 'keys', '']) assert.throws(() => validateAppearanceRequest('openStorageFolder', { ...id, which }));
});

test('every drive surface offers the folder menu and the sign-in stays outside the locked page body', () => {
  for (const file of ['home-dashboard/index.js', 'shell/drive-list.js', 'shell/workspace-chrome.js']) assert.match(read('src/renderer/features/' + file), /openDriveFolderMenu\(/);
  const panel = read('src/renderer/features/split-storage/panel.js');
  // The sign-in (alone or in its two-column wrapper) is a sibling of the body that a locked drive hides, never inside
  // it; the location map leads, as on the Split storage board, and the sign-in follows the body.
  const section = /this\.heading, this\.intro, (?:(this\.github\.root|this\.ghCols), this\.unavailableText, this\.body|this\.unavailableText, this\.body, (this\.github\.root|this\.ghCols))\]/.exec(panel);
  assert.ok(section, 'the sign-in sits outside the locked body');
  if ((section[1] || section[2]) === 'this.ghCols') assert.match(panel, /this\.ghCols = element\('div', \{ class: 'gh-cols' \}, \[this\.github\.root,/);
  for (const name of GITHUB_SIGN_IN_METHODS) assert.match(read('src/renderer/app.js'), new RegExp(`'${name}'`));
});
