import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createReasonRegistry, isGreyedOut } from '../src/renderer/features/shell/disabled-explainer.js';
import { SHELL_COPY } from '../src/renderer/features/shell/copy.js';

const el = (attrs = {}, matches = () => true) => ({ attrs, disabled: Boolean(attrs.disabled), matches, getAttribute: k => attrs[k] ?? null, hasAttribute: k => k in attrs });

test('a control counts as greyed out when disabled or aria-disabled', () => {
  assert.equal(isGreyedOut(el({ disabled: true })), true);
  assert.equal(isGreyedOut(el({ 'aria-disabled': 'true' })), true);
  assert.equal(isGreyedOut(el({})), false);
});

test('every reason from every matching provider is listed, with its steps', () => {
  const registry = createReasonRegistry();
  registry.add('#a', () => [{ text: 'Storage is not chosen', steps: [{ text: 'Choose a folder', action: { label: 'Choose', run() {} } }] }]);
  registry.add('#a', () => [{ text: 'Type the password', steps: [{ text: 'Type it', done: true }] }]);
  const reasons = registry.reasons(el({}, sel => sel === '#a'));
  assert.equal(reasons.length, 2, 'two blocking reasons are both listed');
  assert.equal(reasons[0].steps[0].action.label, 'Choose');
  assert.equal(reasons[1].steps[0].done, true);
});

test('without a provider the control\'s own recorded reason is used, never a generic line', () => {
  const registry = createReasonRegistry();
  assert.deepEqual(registry.reasons(el({ 'data-disabled-reason': 'Lock the drive first.' }, () => false)), [{ text: 'Lock the drive first.', steps: [] }]);
  assert.deepEqual(registry.reasons(el({}, () => false)), []);
});

test('the explainer is installed, styled as glass and its copy is in Cantonese too', () => {
  const app = readFileSync(new URL('../src/renderer/app.js', import.meta.url), 'utf8');
  assert.match(app, /installDisabledExplainer\(\{doc:document,registry:disabledReasons/);
  const css = readFileSync(new URL('../src/renderer/features/shell/expressive-glass.css', import.meta.url), 'utf8');
  assert.match(css, /\.disabled-explainer\{position:fixed/);
  assert.match(css, /forced-colors:active\)\{\.disabled-explainer/);
  for (const key of ['Why {name} is greyed out', '{count} things block it right now', 'Choose folder', 'No reason is recorded for this control yet.']) assert.ok(SHELL_COPY[key], key);
});
