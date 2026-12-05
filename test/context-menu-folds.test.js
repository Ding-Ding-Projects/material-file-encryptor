// The menu row layout the context menu boards draw: folds (Customize, Move into group, Arrange) wait behind one
// expandable row, Customize comes after the other rows, destructive rows come last, and searching shows matches flat.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {layoutMenuRows, foldOf} from '../src/shared/surface/context-menu.js';

const group = {id: 'group', label: {en: 'Move into group'}, icon: 'workspaces'};
const items = [
  {label: 'Pin tab', section: 0},
  {label: 'No group', section: 0, fold: group},
  {label: 'Keep safe', section: 0, fold: group},
  {label: 'Tab colour', section: 0},
  {label: 'Delete', section: 3, danger: true},
  {label: 'Close', section: 1},
  {label: 'Edit appearance…', group: 'customize'},
  {label: 'Copy text', section: 2}
];
const all = items.map((item, index) => ({id: String(index), text: item.label}));
const shape = rows => rows.map(row => row.fold ? `[${row.fold.id}${row.open ? ' open' : ''}]` : (row.child ? '  ' : '') + row.text);

test('folded rows wait behind one row placed where the first of them is', () => {
  assert.deepEqual(shape(layoutMenuRows(all, items)), ['Pin tab', '[group]', 'Tab colour', 'Close', 'Copy text', '[customize]', 'Delete']);
});

test('an open fold lists its rows under it, indented; Customize stays after every other row', () => {
  assert.deepEqual(shape(layoutMenuRows(all, items, new Set(['group', 'customize']))), ['Pin tab', '[group open]', '  No group', '  Keep safe', 'Tab colour', 'Close', 'Copy text', '[customize open]', '  Edit appearance…', 'Delete']);
});

test('a fold row takes the section of its first row, so no divider appears around it', () => {
  const rows = layoutMenuRows(all, items);
  assert.equal(rows.find(row => row.fold?.id === 'group').section, 0);
  assert.equal(rows.find(row => row.fold?.id === 'customize').section, 'fold:customize');
  assert.equal(rows.at(-1).section, 'danger');
});

test('while searching every match is shown flat, folded or not', () => {
  const matched = all.filter(row => /e/i.test(row.text));
  assert.deepEqual(shape(layoutMenuRows(matched, items, new Set(), true)), matched.map(row => row.text));
});

test('only the customize group and a valid fold count as folds', () => {
  assert.equal(foldOf({group: 'customize'}).id, 'customize');
  assert.equal(foldOf({fold: group}), group);
  assert.equal(foldOf({fold: {id: ''}}), null);
  assert.equal(foldOf({}), null);
});

test('every context menu opens with a search pill named for its menu and the shared pattern builder', () => {
  const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const menu = read('src/shared/surface/context-menu.js'), app = read('src/renderer/app.js'), dock = read('src/renderer/features/shell/dock-workspace.js');
  assert.match(menu, /element\('mfe-search',\{label:localized\(this\.searchLabel\|\|\{en:'Search actions'/);
  assert.match(menu, /setAttribute\('data-pill',''\)/);
  assert.match(app, /searchLabel:\{en:'Search actions'/);
  assert.match(app, /searchLabel:\{en:'Search settings and actions'/);
  assert.match(dock, /searchLabel: text\('Search tab actions'/);
  const search = read('src/shared/surface/search.js');
  assert.match(search, /class:'regex-toggle'/, 'the pill keeps the regex builder toggle');
  assert.match(search, /:host\(\[data-pill\]\) \.query\{min-width:0;--md-outlined-text-field-container-shape:0px;/, 'a pill field is not pushed out of view by the rounded shape');
});
