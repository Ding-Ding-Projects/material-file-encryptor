import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { signInSceneMarkup, signInSceneKind, codeTileParts } from '../src/renderer/features/split-storage/github-sign-in-art.js';
import { GITHUB_SIGN_IN_STYLE } from '../src/renderer/features/split-storage/github-sign-in-style.js';

test('each sign-in state draws its own scene and unknown states draw the quiet one', () => {
  const kinds = ['missing', 'out', 'waiting', 'in', 'failed'];
  const drawings = kinds.map(kind => signInSceneMarkup(kind));
  assert.equal(new Set(drawings).size, kinds.length);
  assert.equal(signInSceneMarkup('nonsense'), signInSceneMarkup('out'));
  for (const drawing of drawings) assert.match(drawing, /aria-hidden="true"/);
  assert.match(signInSceneMarkup('in'), /gh-ok-mark/); assert.match(signInSceneMarkup('waiting'), /gh-clock-hands/);
});

test('the scene follows the view and a signed-in account that cannot write shows the problem scene', () => {
  const view = (state, extra = {}) => signInSceneKind({ ready: true, state, reason: null, canUpload: null, ...extra });
  assert.equal(view('signed-in', { canUpload: true }), 'in'); assert.equal(view('signed-in', { canUpload: false }), 'failed');
  assert.equal(view('starting'), 'waiting'); assert.equal(view('waiting'), 'waiting'); assert.equal(view('signed-out'), 'out');
  assert.equal(view('failed'), 'failed'); assert.equal(view('idle', { reason: 'tool-missing' }), 'missing');
  assert.equal(signInSceneKind({ ready: false, state: 'idle' }), 'missing');
});

test('only a well formed code becomes tiles, and the dash is not a tile', () => {
  assert.deepEqual(codeTileParts('AB12-CD34').map(part => part.char ?? '-').join(''), 'AB12-CD34');
  assert.equal(codeTileParts('AB12-CD34').filter(part => part.dash).length, 1);
  for (const bad of [null, '', 'ab12-cd34', 'AB12CD34', '<img>-1234']) assert.deepEqual(codeTileParts(bad), []);
});

test('the sign-in card style has no inline styles, still states and no raw colors', () => {
  assert.match(GITHUB_SIGN_IN_STYLE, /prefers-reduced-motion/); assert.match(GITHUB_SIGN_IN_STYLE, /data-low-stimulation/); assert.match(GITHUB_SIGN_IN_STYLE, /forced-colors/);
  assert.doesNotMatch(GITHUB_SIGN_IN_STYLE, /cubic-bezier|#[0-9a-f]{6}\b/i);
  const panel = fs.readFileSync(new URL('../src/renderer/features/split-storage/github-sign-in-panel.js', import.meta.url), 'utf8');
  assert.doesNotMatch(panel, /setAttribute\('style'|\.style\.cssText|style="/);
});
