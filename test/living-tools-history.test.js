import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LOCAL_TOOL_CATEGORIES, LOCAL_TOOL_LABELS} from '../src/shared/surface/local-tools-catalog.js';
import {TASK_GROUPS, TOOL_GLYPHS, arrangeTools, groupShape} from '../src/renderer/features/local-tools/groups.js';
import {createPinStore} from '../src/renderer/features/local-tools/pins.js';
import {timelineModel, smoothPath, TIMELINE_LIMIT} from '../src/renderer/features/living-vault/timeline.js';
import {partsDrawing, PART_LIMIT} from '../src/renderer/features/living-vault/parts-drawing.js';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const catalogIds = LOCAL_TOOL_CATEGORIES.flatMap(category => category.items);
const memoryStorage = (initial = {}) => { const data = {...initial}; return {getItem: key => data[key] ?? null, setItem: (key, value) => { data[key] = value; }, data}; };

test('every catalogued tool sits in exactly one task group and has a name and a glyph', () => {
  const grouped = TASK_GROUPS.flatMap(group => group.ids);
  assert.deepEqual([...grouped].sort(), [...catalogIds].sort());
  assert.equal(new Set(grouped).size, grouped.length);
  for (const id of catalogIds) { assert.ok(LOCAL_TOOL_LABELS[id], id); assert.ok(TOOL_GLYPHS[id], id); }
});
test('arranging tools never drops or repeats one, gathers pins first and keeps unknown tools visible', () => {
  const ids = [...catalogIds, 'future-tool'];
  const groups = arrangeTools(ids, ['ollama', 'missing', 'drawing']);
  assert.equal(groups[0].id, 'pinned'); assert.deepEqual(groups[0].ids, ['ollama', 'drawing']);
  const flat = groups.flatMap(group => group.ids);
  assert.deepEqual([...flat].sort(), [...ids].sort());
  assert.equal(groups.at(-1).id, 'more'); assert.deepEqual(groups.at(-1).ids, ['future-tool']);
  assert.equal(arrangeTools(ids, []).some(group => group.id === 'pinned'), false);
});
test('every group has its own drawn shape with finite coordinates', () => {
  const shapes = new Set();
  for (const kind of new Set(TASK_GROUPS.map(group => group.shape).concat('star'))) { const d = groupShape(kind); assert.doesNotMatch(d, /NaN|Infinity/); shapes.add(d); }
  assert.equal(shapes.size, new Set(TASK_GROUPS.map(group => group.shape).concat('star')).size);
});
test('pins persist, ignore junk and survive blocked storage honestly', () => {
  const storage = memoryStorage();
  const store = createPinStore({storage});
  assert.equal(store.toggle('drawing'), true); assert.equal(store.toggle('ollama'), true); assert.equal(store.toggle('drawing'), false);
  assert.deepEqual(createPinStore({storage}).list(), ['ollama']);
  assert.equal(store.toggle('<script>'), false); assert.deepEqual(store.list(), ['ollama']);
  assert.deepEqual(createPinStore({storage: memoryStorage({'mfe.local-tools.pins.v1': '{"nope":1}'})}).list(), []);
  const blocked = createPinStore({storage: {getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }}});
  assert.equal(blocked.toggle('drawing'), true); assert.equal(blocked.persisted, false); assert.deepEqual(blocked.list(), ['drawing']);
});
test('the timeline orders real versions, keeps the selected one in view and never produces NaN', () => {
  const records = Array.from({length: 30}, (_, i) => ({id: `v${i}`, timestampUtc: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), isAvailable: i !== 5}));
  const model = timelineModel([...records].reverse(), 'v2');
  assert.equal(model.points.length, TIMELINE_LIMIT); assert.equal(model.total, 30); assert.equal(model.omitted, 18);
  assert.ok(model.points.some(point => point.id === 'v2' && point.selected));
  const xs = model.points.map(point => point.x); assert.deepEqual(xs, [...xs].sort((a, b) => a - b));
  assert.equal(model.points.at(-1).id, 'v29'); assert.equal(model.points.at(-1).kind, 'now');
  assert.doesNotMatch(model.path, /NaN|Infinity/);
  assert.deepEqual(timelineModel([], null).points, []); assert.equal(smoothPath([{x: 1, y: 1}]), '');
  assert.equal(timelineModel([{id: 'a', timestampUtc: 'not a date'}, {id: 'b', timestampUtc: '2026-12-01T00:00:00Z'}], 'b').points.length, 1);
});
test('the parts drawing has one node per part, is repeatable and bounded', () => {
  const six = partsDrawing('file-1', 6, {kept: true});
  assert.equal(six.nodes.length, 6); assert.deepEqual(six, partsDrawing('file-1', 6, {kept: true}));
  assert.notDeepEqual(six.nodes, partsDrawing('file-2', 6).nodes);
  assert.equal(partsDrawing('x', 5000).nodes.length, PART_LIMIT); assert.equal(partsDrawing('x', 5000).links.length, 0);
  assert.equal(partsDrawing('x', 0).nodes.length, 0); assert.equal(partsDrawing('x', 'abc').nodes.length, 0);
  for (const node of partsDrawing('y', 60).nodes) { assert.ok(node.x >= 0 && node.x <= 100 && node.y >= 0 && node.y <= 100); }
});
test('the header offers one action slot and the pages hand their main action to it', () => {
  const intro = read('src/renderer/features/shell/page-intro.js');
  assert.match(intro, /page-intro-action/); assert.match(intro, /data-header-action/); assert.match(intro, /mfe:header-action/);
  assert.match(read('src/renderer/features/local-tools/index.js'), /'data-header-action': ''/);
  assert.match(read('src/renderer/app.js'), /saveVersion\.setAttribute\('data-header-action'/);
});
test('pages under the shared header do not repeat its title', () => {
  const css = read('src/renderer/features/shell/clear-layout.css');
  assert.match(css, /mfe-main-workspace:has\(>\.page-intro\)>\.view>\.page-header h1\{display:none\}/);
  const tools = read('src/renderer/features/local-tools/index.js');
  assert.doesNotMatch(tools, /createElement\('h1'\)|el\('h1'/);
});
test('the new sheets avoid inline styles, stop for reduced motion and keep 44 px quick entry controls', () => {
  for (const file of ['src/renderer/features/living-vault/living-pages.css', 'src/renderer/features/local-tools/local-tools.css']) {
    const css = read(file);
    assert.doesNotMatch(css, /cubic-bezier|ease-in|ease-out/); assert.match(css, /prefers-reduced-motion:reduce/); assert.match(css, /data-low-stimulation=true/);
  }
  assert.match(read('src/renderer/features/living-vault/living-pages.css'), /\.quick-add-control\{min-height:44px/);
  for (const file of ['src/renderer/features/living-vault/timeline.js', 'src/renderer/features/living-vault/parts-drawing.js', 'src/renderer/features/local-tools/index.js']) assert.doesNotMatch(read(file), /setAttribute\('style'/);
});
