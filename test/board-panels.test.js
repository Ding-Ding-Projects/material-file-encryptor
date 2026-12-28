import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const {summarizeOffline, summarizeArchive, acceptsRow, ARCHIVE_FILTERS} = await import('../src/renderer/features/shell/board-panels.js');
const {ringFraction, storageRing, shortBytes} = await import('../src/renderer/features/home-dashboard/storage-ring.js');
const {driveStorageSpace} = await import('../src/main/drive-storage-space.js');
const {validateAppearanceRequest} = await import('../src/main/drive-appearance/ipc.js');
const {createCleanMessToast} = await import('../src/renderer/features/clean-mess-reminder/toast.js');
const {mountBulkBar, createBulkSelection, bulkLabels} = await import('../src/shared/surface/bulk-actions.js');

class Node {
  constructor(name) { this.localName = name; this.children = []; this.attributes = {}; this.listeners = {}; this.dataset = {}; this.textContent = ''; this.className = ''; this.removed = false; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  addEventListener(name, handler) { this.listeners[name] = handler; }
  remove() { this.removed = true; }
}
const fakeDoc = () => ({createElement: name => new Node(name), createElementNS: (namespace, name) => new Node(name), body: new Node('body')});
const walk = node => [node, ...node.children.flatMap(walk)];

test('the offline panel counts only files really marked offline, and sums only real sizes', () => {
  assert.deepEqual(summarizeOffline([{offline: true, size: 100}, {offline: false, size: 900}, {offline: true, size: 'x'}, {offline: true, size: -5}, null]), {count: 3, bytes: 100});
  assert.deepEqual(summarizeOffline(undefined), {count: 0, bytes: 0});
});

test('the archive panels summarise the rows without inventing anything', () => {
  const rows = [{timestampUtc: '2026-11-02T09:40:00Z', length: 100, isDirectory: false, isAvailable: true}, {timestampUtc: '2026-11-21T20:31:00Z', length: 999, isDirectory: true, isAvailable: false}, {timestampUtc: 'nonsense', length: 50, isAvailable: true}];
  const summary = summarizeArchive(rows);
  assert.equal(summary.count, 3); assert.equal(summary.bytes, 150); assert.equal(summary.unreadable, 1); assert.equal(summary.oldest, Date.parse('2026-11-02T09:40:00Z'));
  assert.deepEqual(summarizeArchive([]), {count: 0, bytes: 0, oldest: null, unreadable: 0});
});

test('the history chips filter on fields the rows really carry, never on a made-up kind', () => {
  assert.deepEqual(ARCHIVE_FILTERS.map(([id]) => id), ['all', 'files', 'folders', 'unreadable']);
  const rows = [{isDirectory: false, isAvailable: true}, {isDirectory: true, isAvailable: true}, {isDirectory: false, isAvailable: false}];
  assert.equal(rows.filter(row => acceptsRow('files', row)).length, 2);
  assert.equal(rows.filter(row => acceptsRow('folders', row)).length, 1);
  assert.equal(rows.filter(row => acceptsRow('unreadable', row)).length, 1);
  assert.equal(rows.filter(row => acceptsRow('all', row)).length, 3);
  for (const [, label] of ARCHIVE_FILTERS) assert.ok(label.yue && label.en, 'every chip has both languages');
});

test('the storage ring is drawn only from real numbers', () => {
  assert.equal(ringFraction({usedBytes: 5, totalBytes: 10}), 0.5);
  for (const bad of [null, undefined, {}, {usedBytes: 11, totalBytes: 10}, {usedBytes: -1, totalBytes: 10}, {usedBytes: 1, totalBytes: 0}, {usedBytes: 'a', totalBytes: 10}]) { assert.equal(ringFraction(bad), null); assert.equal(storageRing(fakeDoc(), bad), null); }
  const ring = storageRing(fakeDoc(), {usedBytes: 25, totalBytes: 100}, {label: 'disk'});
  assert.equal(ring.dataset.percent, '25'); assert.equal(ring.attributes.role, 'img'); assert.equal(ring.attributes['aria-label'], 'disk');
  const arc = walk(ring).find(node => node.attributes.class === 'ring-value');
  assert.match(arc.attributes['stroke-dasharray'], /^31\.\d+ 125\.\d+$/);
  assert.equal(shortBytes(1.9 * 2 ** 30), '1.9 GB');
});

test('the disk numbers come from statfs, carry no path, and say unavailable when they cannot be read', async () => {
  const ok = await driveStorageSpace('D:\\Example', {statfs: async () => ({bsize: 4096, blocks: 1000, bavail: 250})});
  assert.deepEqual(ok, {available: true, totalBytes: 4096000, freeBytes: 1024000, usedBytes: 3072000});
  assert.ok(!JSON.stringify(ok).includes('Example'));
  for (const bad of [async () => { throw new Error('no disk'); }, async () => ({bsize: 4096, blocks: 0, bavail: 0}), async () => ({bsize: 4096, blocks: 10, bavail: 20}), async () => ({bsize: 'x', blocks: 10, bavail: 2})]) assert.deepEqual(await driveStorageSpace('D:\\Example', {statfs: bad}), {available: false});
  for (const none of [undefined, null, '', 5]) assert.deepEqual(await driveStorageSpace(none, {statfs: async () => { throw new Error('must not be called'); }}), {available: false});
});

test('the disk request takes a session id and nothing else, and the bridge exposes it', () => {
  const id = 'session-1';
  assert.deepEqual(validateAppearanceRequest('driveStorageSpace', {sessionId: id}), {sessionId: id});
  for (const bad of [{}, {sessionId: '../x'}, {sessionId: id, path: 'C:\\'}, {sessionId: 5}, null, [], {sessionId: 'a'.repeat(65)}]) assert.throws(() => validateAppearanceRequest('driveStorageSpace', bad));
  assert.match(read('src/main/preload.cjs'), /driveStorageSpace: sessionId => invoke\('driveStorageSpace', \{ sessionId \}\)/);
  const main = read('src/main/main.js');
  const handler = main.slice(main.indexOf("if (method === 'driveStorageSpace')"), main.indexOf("if (method === 'driveStorageSpace')") + 400);
  assert.match(handler, /return driveStorageSpace\(/);
});

test('the reminder card closes itself when a choice is made and hands the choice to the reminder', () => {
  const doc = fakeDoc();
  const chosen = [];
  const toast = createCleanMessToast({doc, translate: text => text + '!', onAction: id => chosen.push(id)});
  const id = toast.show({title: 'Title', message: 'Reason', recovery: [{id: 'a:cleaned', label: 'Cleaned'}, {id: 'a:later', label: 'Later'}, {id: 'a:off', label: 'Off'}]});
  assert.equal(toast.current, id);
  const card = doc.body.children[0];
  assert.equal(card.attributes.role, 'status'); assert.equal(card.attributes['aria-live'], 'polite');
  const buttons = walk(card).filter(node => node.attributes['data-action']);
  assert.deepEqual(buttons.map(node => node.textContent), ['Cleaned!', 'Later!', 'Off!']);
  assert.equal(walk(card).find(node => node.localName === 'h2').textContent, 'Title!');
  buttons[1].listeners.click();
  assert.deepEqual(chosen, ['a:later']); assert.equal(card.removed, true); assert.equal(toast.current, null);
  assert.equal(toast.hide('stale'), false);
});

test('a bulk bar given label functions follows a language change at the next refresh', () => {
  const doc = fakeDoc();
  const selection = createBulkSelection();
  let language = 'en';
  const labels = () => bulkLabels((en, yue) => (language === 'en' ? en : yue));
  const bar = mountBulkBar({doc, host: new Node('div'), labels, noun: () => (language === 'en' ? 'versions' : '版本'), selection, getShown: () => ['a', 'b']});
  assert.equal(bar.status.textContent, 'Nothing selected (2 versions)');
  language = 'yue'; bar.refresh();
  assert.equal(bar.status.textContent, '未選取任何項目 (2 版本)');
  assert.ok(bar.bar.children.some(node => node.textContent === '反轉選取'));
});

test('the file actions stay in the command bar, and the details pane adds no rename or move that the app lacks', () => {
  const source = read('src/renderer/features/shell/workspace-chrome.js'), html = read('src/renderer/index.html'), app = read('src/renderer/app.js');
  // As the app window design draws Details, it shows the file and holds no copies of the commands.
  assert.doesNotMatch(source, /inspector-actions/);
  for (const id of ['open-button', 'offline-button', 'export-button', 'share-button', 'delete-button', 'delete-without-recycle-button']) assert.match(html, new RegExp(`<md-text-button id="${id}"`), id);
  assert.match(app, /detailsButton\.id='file-details-button'/);
  assert.doesNotMatch(source, /rename|move-to/i);
});

test('an empty History or Recycle Bin shows a drawn scene instead of bare column headings and an idle toolbar', () => {
  const panels = read('src/renderer/features/shell/board-panels.js'), css = read('src/renderer/features/living-vault/living-vault.css');
  assert.match(panels, /archive-scene[\s\S]*emptyScene\(doc, kind\)[\s\S]*message\.before\(scene\)/);
  assert.match(css, /#view-history:has\(#history-list:empty\) \.archive-scene/);
  assert.match(css, /#view-history:has\(#history-list:empty\) mfe-data-table/);
  assert.match(css, /\.bulk-bar:not\(:has\(>:not\(\.bulk-status\):not\(\[disabled\]\)\)\)\{display:none\}/, 'a toolbar whose every action is disabled steps aside');
});
