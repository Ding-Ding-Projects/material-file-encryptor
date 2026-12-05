// The app's icons are the optical-size-24 Material Symbols Rounded outlines the design boards draw with the font, taken
// from pinned files, and the Icons board lists every icon name the app uses with the glyph the app draws for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {SYMBOL_NAMES, OUTLINE, FILLED} from '../src/renderer/material-symbols.js';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('assets/material-symbols-rounded-24/manifest.json', root), 'utf8'));

test('the generated module is current with its pinned source', () => {
  const run = spawnSync(process.execPath, ['scripts/build-material-symbols.mjs', '--check'], {cwd: root, encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr || run.stdout);
});

test('every symbol the app uses has pinned outlined and filled files whose bytes match the manifest', () => {
  for (const name of new Set(Object.values(SYMBOL_NAMES))) for (const file of [`${name}.svg`, `${name}-fill.svg`]) {
    const pin = manifest.files[file];
    assert.ok(pin, `${file} is pinned`);
    assert.match(pin.url, /^https:\/\/fonts\.gstatic\.com\/s\/i\/short-term\/release\/materialsymbolsrounded\/[a-z0-9_]+\/(default|fill1)\/24px\.svg$/, `${file} comes from the optical-size-24 release`);
    assert.equal(createHash('sha256').update(readFileSync(new URL(`assets/material-symbols-rounded-24/${file}`, root))).digest('hex'), pin.sha256, `${file} bytes`);
  }
  assert.match(readFileSync(new URL('assets/material-symbols-rounded-24/LICENSE', root), 'utf8'), /Apache License/);
});

test('the outlines are the optical-size-24 shapes, not the lighter size-48 ones', () => {
  // At optical size 24 the lock body's side strokes are 80 units wide (160 to 240); the size-48 outline uses 60.
  assert.match(OUTLINE.lock, /^M240-80q/);
  assert.notEqual(OUTLINE.lock, FILLED.lock);
  for (const [app, d] of Object.entries(OUTLINE)) assert.ok(d.length > 20 && FILLED[app].length > 20, app);
});

test('the Icons board lists every app icon name with the glyph the app draws for it', () => {
  const board = readFileSync(new URL('design/material-polish-2026-12/project/Icons.dc.html', root), 'utf8');
  const list = board.slice(board.indexOf('const G=['), board.indexOf('];', board.indexOf('const G=[')));
  const listed = Object.fromEntries([...list.matchAll(/'[^']+','([^']+)'/g)].flatMap(([, pairs]) => pairs.split('|').map(pair => pair.split(' '))));
  assert.deepEqual(listed, {...SYMBOL_NAMES});
  assert.doesNotMatch(board, /'opsz' (?!24)\d+/, 'every glyph on the sheet uses optical size 24, as the app does');
});
