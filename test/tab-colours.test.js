import test from 'node:test';
import assert from 'node:assert/strict';
import {createTabColours} from '../src/renderer/features/shell/tab-colours.js';

test('legacy presets and exact colours survive reload independently by destination', () => {
  let data = JSON.stringify({version:1, tabs:{drive:'green', history:'rainbow', settings:'url(bad)'}});
  const storage = {getItem: () => data, setItem: (key, next) => { data = next; }};
  const colours = createTabColours(storage);
  assert.equal(colours.get('drive'), 'green');
  assert.equal(colours.get('settings'), 'default');
  assert.throws(() => colours.set('drive', 'var(--unsafe)'));
  colours.set('drive', '#ffffff');
  colours.set('settings', '#00000080');
  const restored = createTabColours(storage);
  assert.equal(restored.get('history'), 'rainbow');
  assert.equal(restored.get('settings'), '#00000080');
  assert.equal(restored.get('drive'), '#ffffff');
  restored.set('settings', 'default');
  assert.deepEqual(JSON.parse(data), {version:1, tabs:{drive:'#ffffff', history:'rainbow'}});
});

test('an invalid store and a failed write leave the accepted colour unchanged', () => {
  const colours = createTabColours({getItem: () => '{', setItem: () => { throw Error('quota'); }});
  assert.throws(() => colours.set('drive', 'rainbow'), /quota/);
  assert.equal(colours.get('drive'), 'default');
});
