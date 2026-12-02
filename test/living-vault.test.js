import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ART_FAMILIES, driveArt, renderDriveArt} from '../src/shared/drive-art.js';
import {announceDrive, driveAvatar, driveIdentity} from '../src/renderer/features/living-vault/identity.js';
import {SCENE_KINDS, emptyScene} from '../src/renderer/features/living-vault/scenes.js';

const css = fs.readFileSync(new URL('../src/renderer/features/living-vault/living-vault.css', import.meta.url), 'utf8');
const node = tag => ({tag, attrs: {}, dataset: {}, children: [], props: {}, style: {setProperty(k, v) { this[k] = v; }}, setAttribute(k, v) { this.attrs[k] = v; }, append(...n) { this.children.push(...n); }, replaceChildren(...n) { this.children = n; }});
const doc = () => ({createElement: node, createElementNS: (_, tag) => node(tag), documentElement: node('html'), events: [], defaultView: {CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } }}, dispatchEvent(event) { this.events.push(event); }});

test('the same drive always gets the same picture, and different drives differ', () => {
  assert.deepEqual(driveArt('a'), driveArt('a'));
  const pictures = new Set(Array.from({length: 200}, (_, i) => JSON.stringify(driveArt('drive ' + i))));
  assert.equal(pictures.size, 200);
});
test('every pattern family is used and stays drawable', () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) { const art = driveArt('id' + i); seen.add(art.family); assert.ok(art.shapes.length >= 4 && art.shapes.length <= 24); for (const shape of art.shapes) assert.doesNotMatch(shape.d, /NaN|Infinity/); }
  assert.deepEqual([...seen].sort(), [...ART_FAMILIES].sort());
});
test('renaming a drive keeps its picture, because the storage folder is used first', () => {
  assert.equal(driveIdentity({storageDir: 'C:\\A', driveName: 'x'}), driveIdentity({storageDir: 'c:\\a', driveName: 'y'}));
  assert.equal(driveIdentity({}), 'drive');
});
test('a chosen icon wins over the drawn picture, and artwork is hidden from assistive technology', () => {
  assert.equal(driveAvatar(doc(), {driveName: 'x'}, {appearance: {icon: 'data:image/png;base64,AA'}}).tag, 'img');
  assert.equal(renderDriveArt(doc(), 'x').attrs['aria-hidden'], 'true');
  for (const kind of SCENE_KINDS) assert.equal(emptyScene(doc(), kind).attrs['aria-hidden'], 'true');
});
test('the open drive is announced once per change and cleared when none is open', () => {
  const d = doc();
  assert.equal(announceDrive(d, {driveName: 'x'}), true); assert.equal(announceDrive(d, {driveName: 'x'}), false);
  assert.equal(announceDrive(d, null), true);
  assert.equal(d.events.filter(event => event.type === 'mfe:drive-identity').length, 2);
  // The page header hears the drive's name and lock state on every call, so a rename or a lock still reaches it.
  assert.deepEqual(d.events.filter(event => event.type === 'mfe:drive-heading').map(event => event.detail), [{name: 'x', locked: true}, {name: 'x', locked: true}, {name: '', locked: true}]);
});
test('every animated part has a still state for reduced motion and for motion off', () => {
  // Only the animation:none declarations count, each taken to the end of its own line.
  const lineWith = start => css.split(String.fromCharCode(10)).filter(line => line.startsWith(start) && line.includes('animation:none')).join(' ');
  const still = text => text.slice(0, text.indexOf('{animation:none'));
  const media = still(lineWith('@media (prefers-reduced-motion:reduce)')), off = still(lineWith(':root:is([data-motion=off]'));
  for (const part of ['.drive-art *', '.empty-scene *', '.page-intro-drift', '.home-drive-card']) { assert.ok(media.includes(part), part); assert.ok(off.includes(part), part); }
});
