import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The drawer filter registers a custom element, so the pure helpers load with the smallest stand-ins that allow it.
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= {get: () => undefined, define() {}};
const {driveSearchRows, visibleDrives, MANY_DRIVES} = await import('../src/renderer/features/shell/drive-search.js');
const {SHELL_COPY} = await import('../src/renderer/features/shell/copy.js');

const read = relative => fs.readFileSync(new URL('../' + relative, import.meta.url), 'utf8');
const sessions = [
  {sessionId: 'a', driveName: 'Family photos', driveLetter: 'P', locked: false},
  {sessionId: 'b', driveName: 'Tax records', driveLetter: 'T', locked: true},
  {sessionId: 'c', driveName: '', driveLetter: '', locked: true}
];
const describe = {name: (session, index) => session.driveName || `Vault ${index + 1}`, letter: session => session.driveLetter ? session.driveLetter + ':' : '', status: session => session.locked ? 'Locked' : 'Unlocked'};

test('a drive is searchable by letter, name and state, and by the shown name when it has none', () => {
  assert.deepEqual(driveSearchRows(sessions, describe).map(row => row.text), ['P: Family photos Unlocked', 'T: Tax records Locked', 'Vault 3 Locked']);
  assert.deepEqual(driveSearchRows(undefined, describe), []);
});

test('no filter shows every drive', () => {
  const out = visibleDrives(driveSearchRows(sessions, describe), null, 'a');
  assert.deepEqual([...out.visible], ['a', 'b', 'c']);
  assert.deepEqual([out.matches, out.total], [3, 3]);
});

test('the open drive stays visible without being counted as a match', () => {
  const rows = driveSearchRows(sessions, describe);
  const out = visibleDrives(rows, ['b'], 'a');
  assert.deepEqual([...out.visible].sort(), ['a', 'b']);
  assert.equal(out.matches, 1);
  const none = visibleDrives(rows, [], 'a');
  assert.deepEqual([...none.visible], ['a']);
  assert.equal(none.matches, 0);
});

test('an unknown identifier never becomes visible', () => {
  const out = visibleDrives(driveSearchRows(sessions, describe), ['zzz', 'b'], 'gone');
  assert.deepEqual([...out.visible], ['b']);
});

test('the drawer uses the shared search element, wording exists in Cantonese, and motion can be stilled', () => {
  const source = read('src/renderer/features/shell/drive-search.js'), css = read('src/renderer/features/shell/drive-search.css');
  assert.match(source, /createElement\('mfe-search'\)/, 'the regex builder comes with the shared element');
  for (const [, key] of source.matchAll(/\bt\('([^']+)'/g)) assert.ok(SHELL_COPY[key], `missing Cantonese wording: ${key}`);
  assert.match(read('src/renderer/index.html'), /features\/shell\/drive-search\.css/);
  assert.match(read('src/renderer/features/shell/workspace-chrome.js'), /driveSearch\.update\(/);
  assert.match(css, /\.tree-drive\[hidden\]\{display:none\}/);
  assert.match(css, /prefers-reduced-motion:reduce[^}]*\.tree-drive\.is-entering\{animation:none\}/);
  assert.match(css, /data-low-stimulation=true/);
  assert.ok(MANY_DRIVES >= 5 && MANY_DRIVES <= 12);
});

test('drawer rows use the dense height where the drawer really reads it, with no extra padding around the label', () => {
  const layout = read('src/renderer/features/shell/clear-layout.css'), nav = read('src/renderer/features/shell/navigation.js');
  assert.match(layout, /\.app-shell>\.sidebar\{--v2-nav-row:40px\}/);
  assert.match(layout, /pointer:coarse\)\{\.app-shell>\.sidebar\{--v2-nav-row:48px\}/);
  assert.match(nav, /\.row\{display:flex;width:100%;padding-block:0;/);
});

test('the title bar search says what it searches: pages and commands, not files on every drive', () => {
  const nav = read('src/renderer/features/shell/navigation.js');
  assert.doesNotMatch(nav, /'Search all drives'/);
  assert.match(nav, /placeholder:this\.t\('Search pages and commands'/);
});
