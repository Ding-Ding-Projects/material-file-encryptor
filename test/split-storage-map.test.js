import test from 'node:test';
import assert from 'node:assert/strict';
import { mapLayout, islandRadius, roadWidth, islandPath, islandScale, activeLocationIds, mirrorSummary, weightForPercent, HUB, MAP_WIDTH, MAP_HEIGHT } from '../src/renderer/features/split-storage/map-model.js';

const row = (id, patch = {}) => ({ id, role: 'share', kind: 'folder', label: id, weight: 1, enabled: true, connected: true, ...patch });

test('an island and its road grow with the real share and stay inside the map', () => {
  const layout = mapLayout([row('a', { weight: 6 }), row('b', { weight: 3 }), row('c', { weight: 1 })]);
  const [a, b, c] = layout.islands;
  assert.deepEqual([a.share, b.share, c.share], [60, 30, 10]);
  assert.ok(a.r > b.r && b.r > c.r, 'the radius follows the share');
  assert.ok(a.roadWidth > b.roadWidth && b.roadWidth > c.roadWidth, 'the road width follows the share');
  for (const island of layout.islands) assert.ok(island.x - island.r >= 0 && island.x + island.r <= MAP_WIDTH && island.y - island.r >= 0 && island.y + island.r <= MAP_HEIGHT, `${island.id} fits inside the map`);
  assert.equal(layout.hub.x, HUB.x);
});

test('size helpers are bounded and monotonic', () => {
  assert.ok(islandRadius(0) < islandRadius(10) && islandRadius(10) < islandRadius(100));
  assert.equal(roadWidth(0), 2); assert.ok(roadWidth(100) <= 14); assert.equal(roadWidth(undefined), 2);
  assert.equal(islandScale(3), 1); assert.ok(islandScale(16) >= 0.55 && islandScale(16) < 1);
  const many = mapLayout(Array.from({ length: 16 }, (_unused, index) => row('l' + index)));
  for (const island of many.islands) assert.ok(island.y + island.r <= MAP_HEIGHT && island.x + island.r <= MAP_WIDTH);
  assert.equal(mapLayout(Array.from({ length: 40 }, (_unused, index) => row('l' + index))).islands.length, 16, 'at most sixteen locations are drawn');
});

test('the outline is a closed scalloped path and different kinds differ', () => {
  const path = islandPath(100, 100, 40, 8);
  assert.match(path, /^M[\d. -]+(L[\d. -]+)+Z$/);
  assert.equal(path.split('L').length, 72);
  assert.notEqual(path, islandPath(100, 100, 40, 10));
  const kinds = mapLayout([row('a'), row('b', { kind: 'registry' }), row('c', { kind: 'cheaplfs' })]).islands.map(island => island.outline);
  assert.equal(new Set(kinds.map(outline => outline.length + outline.slice(0, 9))).size >= 2, true);
});

test('parts travel only where something is really being copied', () => {
  const rows = [row('main'), row('usb'), row('m1', { role: 'mirror', kind: 'cheaplfs', syncing: false })];
  assert.equal(mapLayout(rows).copying, false, 'an idle page moves nothing');
  assert.deepEqual([...activeLocationIds(rows, { active: true, phase: 'verifying', currentLocation: 'usb' })], [], 'verifying is not copying');
  assert.deepEqual([...activeLocationIds(rows, { active: true, phase: 'copying', currentLocation: 'usb' })], ['usb'], 'the named location moves');
  assert.deepEqual([...activeLocationIds(rows, { active: true, phase: 'copying', currentLocation: '' })].sort(), ['usb'], 'an unknown target moves only enabled shares, never the main folder or a mirror');
  assert.deepEqual([...activeLocationIds(rows, { active: false, phase: 'copying', currentLocation: 'usb' })], [], 'a finished job moves nothing');
  const synced = mapLayout([...rows.slice(0, 2), row('m1', { role: 'mirror', syncing: true })]);
  assert.equal(synced.islands.find(island => island.id === 'm1').active, true);
  assert.equal(synced.copying, true);
});

test('an offline or switched-off location is flagged and a mirror has no share', () => {
  const layout = mapLayout([row('a'), row('b', { connected: false }), row('c', { enabled: false }), row('m', { role: 'mirror' })]);
  const byId = Object.fromEntries(layout.islands.map(island => [island.id, island]));
  assert.equal(byId.b.offline, true); assert.equal(byId.c.off, true); assert.equal(byId.m.mirror, true); assert.equal(byId.m.share, 0);
  assert.equal(byId.a.share, 100 - byId.b.share - 0, 'a switched-off location holds no share');
});

test('a mirror summary is copying, offline, behind, current or none, and never invents progress', () => {
  assert.equal(mirrorSummary([]).state, 'none');
  assert.equal(mirrorSummary([row('a')]).state, 'none');
  const copying = mirrorSummary([row('m', { role: 'mirror', syncing: true, progress: { uploadedFiles: 2, totalFiles: 9, uploadedBytes: 5 } })]);
  assert.deepEqual([copying.state, copying.done, copying.total, copying.known], ['copying', 2, 9, true]);
  assert.equal(mirrorSummary([row('m', { role: 'mirror', syncing: true })]).known, false, 'no progress figures means no figures claimed');
  assert.equal(mirrorSummary([row('m', { role: 'mirror', connected: false })]).state, 'offline');
  assert.deepEqual([mirrorSummary([row('m', { role: 'mirror', upToDate: false, behindParts: 4 })]).state, mirrorSummary([row('m', { role: 'mirror', upToDate: false, behindParts: 4 })]).behindParts], ['behind', 4]);
  assert.equal(mirrorSummary([row('m', { role: 'mirror', upToDate: true })]).state, 'current');
  assert.equal(mirrorSummary([row('m', { role: 'mirror', enabled: false })]).state, 'none');
});

test('the weight for a wanted share keeps the other weights and refuses when it cannot be set', () => {
  const rows = [row('a', { weight: 2 }), row('b', { weight: 1 }), row('c', { weight: 1 })];
  assert.equal(weightForPercent(rows, 'b', 50), 3, 'b becomes half when the others weigh 3');
  assert.equal(weightForPercent(rows, 'b', 25), 1);
  assert.ok(weightForPercent(rows, 'b', 100) > 0 && weightForPercent(rows, 'b', 100) <= 99 * 3, 'a full share is held back to 99');
  assert.equal(weightForPercent([row('a')], 'a', 50), null, 'a single location has nothing to share with');
  assert.equal(weightForPercent([row('a'), row('m', { role: 'mirror' })], 'm', 50), null);
  assert.equal(weightForPercent(rows, 'nope', 50), null);
  assert.equal(weightForPercent([row('a'), row('b', { enabled: false })], 'a', 50), null, 'a switched-off location takes no part');
});

test('a tag beside an island sits clear of the drive and inside the map', async () => {
  const { tagPlace } = await import('../src/renderer/features/split-storage/map-model.js');
  assert.equal(tagPlace(100, 180, 40).tagSide, 'below');
  assert.equal(tagPlace(280, 60, 40).tagSide, 'left');
  assert.equal(tagPlace(360, 300, 40).tagSide, 'right');
  const layout = mapLayout(Array.from({ length: 5 }, (_unused, index) => row('l' + index)));
  for (const island of layout.islands) assert.ok(island.tagX >= 0 && island.tagX <= 100 && island.tagY >= 0 && island.tagY <= 100, `${island.id} tag stays in the box`);
});

test('the share bar and legend draw each location in its own colour without inline style attributes', async () => {
  const panel = (await import('node:fs')).readFileSync(new URL('../src/renderer/features/split-storage/panel.js', import.meta.url), 'utf8');
  assert.doesNotMatch(panel, /style: `flex-grow/, 'the page forbids inline style attributes, so the bar cannot use them');
  assert.match(panel, /segment\.style\?\.setProperty\?\.\('flex-grow'/);
  for (const tone of ['0', '1', '2', '3']) assert.ok(panel.includes(`.bar>span[data-tone="${tone}"],.legend i[data-tone="${tone}"]{background:var(--split-tone-${tone})}`), `tone ${tone} has its colour`);
  assert.match(panel, /:host-context\(\[data-theme=dark\]\)\{--split-tone-0/);
});
