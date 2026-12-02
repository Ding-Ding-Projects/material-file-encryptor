import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

class Node {
  constructor(tag) { this.localName = tag; this.children = []; this.attributes = {}; this.dataset = {}; this.listeners = {}; }
  append(...values) { this.children.push(...values); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
}
globalThis.HTMLElement = Node;
globalThis.document = { createElement: tag => new Node(tag) };
const { PROTECT_DIALOG_STYLE, protectHeadTile, protectEmptyScene, staggerChildren, protectTabs } = await import('../src/renderer/features/storage-maintenance/protect-dialog-look.js');
const read = relative => fs.readFileSync(new URL('../' + relative, import.meta.url), 'utf8');

test('the header tile and empty scenes exist for the known names and nothing is drawn for others', () => {
  for (const name of ['share', 'link', 'receive', 'server']) assert.ok(protectHeadTile(name), name);
  assert.equal(protectHeadTile('nonsense'), null);
  assert.ok(protectEmptyScene('share', 'Nothing shared yet.')); assert.ok(protectEmptyScene('server', 'No instance yet.'));
  assert.equal(protectEmptyScene('nonsense', 'x'), null);
});

test('the scene carries the sentence as text and the drawing is hidden from assistive technology', () => {
  const scene = protectEmptyScene('share', 'Nothing shared yet.');
  assert.equal(scene.children[1].textContent ?? scene.children[1].text, 'Nothing shared yet.');
  assert.match(scene.children[0].innerHTML ?? scene.children[0].attributes.innerHTML, /aria-hidden="true"/);
});

test('rows are staggered through a custom property on the style object', () => {
  const calls = [], row = i => ({ style: { setProperty: (name, value) => calls.push([i, name, value]) } });
  staggerChildren({ children: [row(0), row(1), row(2)] });
  assert.deepEqual(calls, [[0, '--pd-i', '0'], [1, '--pd-i', '1'], [2, '--pd-i', '2']]);
  assert.doesNotThrow(() => staggerChildren({ children: [{}] })); assert.doesNotThrow(() => staggerChildren(null));
});

test('the look uses motion tokens, has every still state and no raw colors', () => {
  assert.doesNotMatch(PROTECT_DIALOG_STYLE, /cubic-bezier|#[0-9a-f]{3,8}\b/i);
  for (const marker of ['prefers-reduced-motion', 'data-motion=off', 'data-low-stimulation', 'forced-colors', ':hover']) assert.ok(PROTECT_DIALOG_STYLE.includes(marker), marker);
});

test('both dialogs use the shared look and still keep their own ids and actions', () => {
  for (const file of ['src/renderer/features/share/dialog.js', 'src/renderer/features/file-hosting/dialog.js']) {
    const source = read(file);
    assert.match(source, /protect-dialog-look\.js/); assert.match(source, /PROTECT_DIALOG_STYLE/); assert.match(source, /protectHeadTile/);
  }
  assert.match(read('src/renderer/features/share/dialog.js'), /share-revoke-all/); assert.match(read('src/renderer/features/file-hosting/dialog.js'), /hosting-create-link/);
});

test('the advanced backup look is shared by every advanced panel and keeps motion tokens and still states', async () => {
  const { BACKUP_ADVANCED_LOOK } = await import('../src/renderer/features/storage-maintenance/backup-advanced-look.js');
  assert.doesNotMatch(BACKUP_ADVANCED_LOOK, /cubic-bezier|#[0-9a-f]{3,8}\b/i);
  for (const marker of ['prefers-reduced-motion', 'data-motion=off', 'data-low-stimulation', 'forced-colors', ':hover', ':active']) assert.ok(BACKUP_ADVANCED_LOOK.includes(marker), marker);
  for (const file of ['registry-panel', 'vault-image-panel', 'backup-all-panel', 'registry-conflicts-panel', 'index']) assert.match(read(`src/renderer/features/storage-maintenance/${file}.js`), /BACKUP_ADVANCED_LOOK/, file);
  assert.match(read('src/renderer/features/share/dialog.js'), /BACKUP_ADVANCED_LOOK/);
});

test('the dialog tab strip selects by click and keys, wraps around and stays still when disabled', () => {
  const picked = [], tabs = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }];
  const strip = protectTabs(tabs, 'a', id => picked.push(id), { label: 'Sections' });
  assert.equal(strip.attributes.role, 'tablist'); assert.equal(strip.children.length, 3);
  assert.deepEqual(strip.children.map(tab => tab.attributes['aria-selected']), ['true', 'false', 'false']); assert.deepEqual(strip.children.map(tab => tab.tabIndex), [0, -1, -1]);
  strip.children[1].listeners.click(); strip.children[0].listeners.click(); assert.deepEqual(picked, ['b'], 'selecting the current tab does nothing');
  let prevented = 0; const key = (index, name) => strip.children[index].listeners.keydown({ key: name, preventDefault: () => { prevented++; } });
  key(0, 'ArrowLeft'); key(0, 'ArrowRight'); key(0, 'End'); key(2, 'Home'); key(1, 'Enter'); key(0, 'x');
  assert.deepEqual(picked, ['b', 'c', 'b', 'c', 'b']); assert.equal(prevented, 5);
  const still = [], frozen = protectTabs(tabs, 'a', id => still.push(id), { disabled: true });
  frozen.children[1].listeners.click(); frozen.children[1].listeners.keydown({ key: 'Enter', preventDefault() {} });
  assert.deepEqual(still, []); assert.equal(frozen.children[1].attributes['aria-disabled'], 'true');
});

test('both dialogs show their sections as tabs and keep their old actions', () => {
  const share = read('src/renderer/features/share/dialog.js'), hosting = read('src/renderer/features/file-hosting/dialog.js');
  for (const id of ["'list'", "'share'", "'receive'"]) assert.ok(share.includes(id), id);
  for (const id of ["'manage'", "'setup'", "'link'"]) assert.ok(hosting.includes(id), id);
  assert.match(share, /selectTab\(id\)/); assert.match(hosting, /selectTab\(id\)/); assert.match(hosting, /data-label/);
});
