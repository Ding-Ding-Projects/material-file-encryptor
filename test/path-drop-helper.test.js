import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathDropDecision, parseExtensions } from '../src/renderer/features/shell/path-drop-helper.js';

test('a folder box accepts exactly one folder', () => {
  assert.deepEqual(pathDropDecision({ kind: 'folder', items: [{ directory: true, path: 'C:\\Vault' }] }), { ok: true, path: 'C:\\Vault' });
  assert.equal(pathDropDecision({ kind: 'folder', items: [{ directory: false, path: 'C:\\a.txt' }] }).reason, 'wantFolder');
  assert.equal(pathDropDecision({ kind: 'folder', items: [{ directory: true, path: 'C:\\A' }, { directory: true, path: 'C:\\B' }] }).reason, 'many');
  assert.equal(pathDropDecision({ kind: 'folder', items: [] }).reason, 'many');
});

test('a file box refuses folders, missing paths and wrong extensions', () => {
  assert.equal(pathDropDecision({ kind: 'file', items: [{ directory: true, path: 'C:\\A' }] }).reason, 'wantFile');
  assert.equal(pathDropDecision({ kind: 'file', items: [{ directory: false, path: '' }] }).reason, 'unreadable');
  const extensions = parseExtensions('json, .KEY');
  assert.deepEqual(extensions, ['.json', '.key']);
  assert.equal(pathDropDecision({ kind: 'file', extensions, items: [{ directory: false, path: 'C:\\a.txt' }] }).reason, 'extension');
  assert.equal(pathDropDecision({ kind: 'file', extensions, items: [{ directory: false, path: 'C:\\A.Key' }] }).ok, true);
});

test('every path box in the main window carries a drop helper kind', () => {
  const html = readFileSync(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  const fields = [...html.matchAll(/<md-outlined-text-field id="([^"]+)"([^>]*)>/g)];
  const pathBoxes = fields.filter(([, id]) => /(path|storage-input|cache-input)$/.test(id) && !/^(mounted|storage|cache)-path$/.test(id));
  assert.ok(pathBoxes.length >= 4);
  for (const [, id, rest] of pathBoxes) assert.match(rest, /data-path-kind="(folder|file)"/, id + ' has no drop helper');
});
