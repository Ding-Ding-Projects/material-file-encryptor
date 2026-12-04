import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFvarAxes, parseFontFaces, checkTarget } from '../scripts/check-font-proof.mjs';
import { BUNDLED_FONT_MANIFEST } from '../src/shared/fonts/manifest.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const staged = existsSync(path.join(root, 'font-assets')) ? readdirSync(path.join(root, 'font-assets')).map(id => path.join(root, 'font-assets', id, 'renderer')).find(dir => existsSync(dir)) : null;

/** A minimal font with one fvar table holding the given axes. */
function fontWith(axes) {
  const fvar = Buffer.alloc(16 + axes.length * 20);
  fvar.writeUInt16BE(1, 0); fvar.writeUInt16BE(16, 4); fvar.writeUInt16BE(2, 6); fvar.writeUInt16BE(axes.length, 8); fvar.writeUInt16BE(20, 10);
  axes.forEach((axis, index) => { const at = 16 + index * 20; fvar.write(axis.tag, at, 'latin1'); fvar.writeInt32BE(axis.min * 65536, at + 4); fvar.writeInt32BE(axis.default * 65536, at + 8); fvar.writeInt32BE(axis.max * 65536, at + 12); });
  const header = Buffer.alloc(28); header.writeUInt32BE(0x00010000, 0); header.writeUInt16BE(1, 4);
  header.write('fvar', 12, 'latin1'); header.writeUInt32BE(28, 20); header.writeUInt32BE(fvar.length, 24);
  return Buffer.concat([header, fvar]);
}

test('fvar axes are read from the binary', () => {
  assert.deepEqual(readFvarAxes(fontWith([{ tag: 'wght', min: 100, default: 400, max: 900 }])), [{ tag: 'wght', min: 100, default: 400, max: 900 }]);
  assert.deepEqual(readFvarAxes(Buffer.from([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), []);
});

test('font-face ranges are parsed from the staged stylesheet', () => {
  const [face] = parseFontFaces('@font-face { font-family: "A"; src: url("./assets/a.ttf") format("truetype"); font-weight: 100 900; font-stretch: 62.5% 100%; }');
  assert.deepEqual(face, { family: 'A', file: 'a.ttf', weight: [100, 900], stretch: [62.5, 100] });
});

test('digests, axes and declared ranges are checked, and each change turns the check red', () => {
  const bytes = fontWith([{ tag: 'wght', min: 100, default: 400, max: 900 }]);
  const manifest = { assets: [{ name: 'a.ttf', bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), face: { axes: [{ tag: 'wght', min: 100, default: 400, max: 900 }] } }] };
  const css = '@font-face { font-family: "A"; src: url("./assets/a.ttf") format("truetype"); font-weight: 100 900; }';
  const files = dir => ({ [path.join(dir, 'assets', 'a.ttf')]: bytes, [path.join(dir, 'fonts.css')]: Buffer.from(css) });
  const reader = map => file => { if (!map[file]) throw new Error('absent'); return map[file]; };
  assert.deepEqual(checkTarget('/t', manifest, reader(files('/t'))), []);
  const wrongHash = structuredClone(manifest); wrongHash.assets[0].sha256 = '0'.repeat(64);
  assert.ok(checkTarget('/t', wrongHash, reader(files('/t'))).some(problem => /SHA-256/.test(problem)));
  const extraAxis = structuredClone(manifest); extraAxis.assets[0].face.axes.push({ tag: 'wdth', min: 62.5, default: 100, max: 100 });
  assert.ok(checkTarget('/t', extraAxis, reader(files('/t'))).some(problem => /wdth/.test(problem)));
  const wide = files('/t'); wide[path.join('/t', 'fonts.css')] = Buffer.from(css.replace('100 900', '100 1000'));
  assert.ok(checkTarget('/t', manifest, reader(wide)).some(problem => /outside/.test(problem)));
  const stretched = files('/t'); stretched[path.join('/t', 'fonts.css')] = Buffer.from(css.replace('font-weight: 100 900;', 'font-weight: 100 900; font-stretch: 62.5% 100%;'));
  assert.ok(checkTarget('/t', manifest, reader(stretched)).some(problem => /no axis/.test(problem)));
  const missing = files('/t'); delete missing[path.join('/t', 'assets', 'a.ttf')];
  assert.ok(checkTarget('/t', manifest, reader(missing)).some(problem => /missing/.test(problem)));
});

test('the locally staged fonts match the manifest', { skip: staged ? false : 'no staged font output in font-assets/' }, () => {
  assert.deepEqual(checkTarget(staged, BUNDLED_FONT_MANIFEST), []);
  assert.ok(readFileSync(path.join(staged, 'fonts.css'), 'utf8').includes('MFE Noto Sans CJK HK'));
});
