import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseActionsDisabled, disabledStateKey } from '../src/shared/actions-disabled.js';
import { settingsUrl, shouldRoll, DRUMROLL_COPY } from '../src/renderer/features/shell/drumroll.js';
import { createGithubClient } from '../src/features/virtual-disks/remote-pack/github.js';

test('a 422 saying Actions is disabled is recognised for a user, an organization and a repository', () => {
  for (const scope of ['user', 'organization', 'repository']) {
    const info = parseActionsDisabled(`gh: Actions has been disabled for this ${scope}. (HTTP 422)`);
    assert.equal(info.scope, scope); assert.equal(info.status, 422);
    assert.equal(info.message, `Actions has been disabled for this ${scope}.`);
  }
});

test('a 422 for a bad workflow input or another status is not a drumroll', () => {
  assert.equal(parseActionsDisabled('gh: Unexpected inputs provided: ["x"] (HTTP 422)'), null);
  assert.equal(parseActionsDisabled('gh: Actions has been disabled for this user. (HTTP 403)'), null);
  assert.equal(parseActionsDisabled(''), null);
});

test('the GitHub client marks a refused call with the disabled state', async () => {
  const client = createGithubClient({ run: async () => ({ code: 1, stdout: '', stderr: 'Actions has been disabled for this user. (HTTP 422)' }) });
  await assert.rejects(client.account(), error => error.actionsDisabled?.scope === 'user');
});

test('the same unchanged state rolls once, a cleared and returned state rolls again, reduced motion never rolls', () => {
  const info = { scope: 'organization', account: 'acme', message: 'Actions has been disabled for this organization.' };
  const seen = new Set();
  assert.equal(shouldRoll(info, seen), true);
  seen.add(disabledStateKey(info));
  assert.equal(shouldRoll(info, seen), false);
  seen.clear();
  assert.equal(shouldRoll(info, seen), true);
  assert.equal(shouldRoll(info, new Set(), { reducedMotion: true }), false);
});

test('recovery links go to GitHub settings for the revealed account, never a guessed one', () => {
  assert.equal(settingsUrl({ scope: 'repository', account: 'acme/tools' }), 'https://github.com/acme/tools/settings/actions');
  assert.equal(settingsUrl({ scope: 'organization', account: 'acme' }), 'https://github.com/organizations/acme/settings/actions');
  assert.equal(settingsUrl({ scope: 'organization', account: 'bad name/../x' }), 'https://github.com/settings/profile');
  for (const [key, pair] of Object.entries(DRUMROLL_COPY)) assert.ok(pair[0] && pair[1], key);
});

test('the drumroll stops for reduced motion, motion off and Low stimulation, and the app listens for it', () => {
  const css = readFileSync(new URL('../src/renderer/features/shell/expressive-glass.css', import.meta.url), 'utf8');
  assert.match(css, /:root:is\(\[data-motion=off\],\[data-motion=reduced\],\[data-low-stimulation=true\]\) \.drumroll-layer \*/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\.drumroll-layer,\.drumroll-layer \*\{animation:none!important\}\}/);
  const app = readFileSync(new URL('../src/renderer/app.js', import.meta.url), 'utf8');
  assert.match(app, /window\.addEventListener\('mfe:actions-disabled'/);
});
