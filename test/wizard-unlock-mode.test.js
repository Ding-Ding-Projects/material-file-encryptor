import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The packaged app's unlock dialog showed the create wizard's review list (the last new drive's folders, its Cheap
// LFS repository and part size) under the password field, because the review stayed visible with the wizard off.
test('outside create mode the wizard review is hidden with the rest of the wizard chrome', () => {
  const css = fs.readFileSync(new URL('../src/renderer/features/living-vault/living-vault.css', import.meta.url), 'utf8');
  const rule = /#vault-form\[data-wizard=off\] :is\(([^)]*)\)\{display:none\}/.exec(css);
  assert.ok(rule, 'the wizard-off hiding rule exists');
  for (const part of ['.wizard-progress', '.wizard-back', '.wizard-next', '.wizard-review']) assert.ok(rule[1].split(',').includes(part), part);
});
