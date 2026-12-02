import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// A wrong password in the packaged app read "Unlock failed. Check your password or key file. The fine print has
// nowhere to hide." Dialog errors tell the person what to correct, so they keep the exact message; errors on the
// main page keep the chosen humour line.
test('dialog errors show the exact message, main-page errors keep the message style', () => {
  const app = fs.readFileSync(new URL('../src/renderer/app.js', import.meta.url), 'utf8');
  const source = app.slice(app.indexOf('function showError('), app.indexOf('function toast('));
  const nodes = {}; const node = id => nodes[id] ||= {id, hidden: true, textContent: '', scrolled: 0, scrollIntoView() { this.scrolled++; }};
  const calls = [];
  const context = vm.createContext({
    $: node, plainErrorMessage: error => String(error?.message || error), isBackupBusyRefusal: () => false,
    t: (text, options) => { calls.push(options); return options?.message ? `${text} The fine print has nowhere to hide.` : text; },
    foundation: {notify() {}}
  });
  vm.runInContext(source, context);
  context.showError(new Error('Unlock failed. Check your password or key file.'), true);
  assert.equal(nodes['dialog-error'].textContent, 'Unlock failed. Check your password or key file.');
  assert.equal(nodes['dialog-error'].hidden, false);
  assert.equal(nodes['dialog-error'].scrolled, 1, 'the error line is brought into view');
  context.showError(new Error('Disk full.'));
  assert.equal(nodes['main-error-text'].textContent, 'Disk full. The fine print has nowhere to hide.');
});
