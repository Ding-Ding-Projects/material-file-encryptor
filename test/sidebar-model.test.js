import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadSidebar, saveSidebar, moveGroup, moveEntry, addGroup, renameGroup, removeGroup
} from '../src/renderer/features/shell/sidebar-model.js';

const defaults = [
  {id: 'home', name: null, entries: ['home', 'drive', 'history']},
  {id: 'tools', name: null, entries: ['settings']}
];

function memoryStorage(raw) {
  return {
    getItem() { return raw; },
    setItem(key, value) { raw = value; }
  };
}

test('reordering and moving entries uses the final index without mutating the original', () => {
  const initial = structuredClone(defaults);
  const reordered = moveGroup(defaults, 'tools', -1);
  const moved = moveEntry(reordered, 'home', 'home', 2);
  const result = moveEntry(moved, 'drive', 'tools', 0);
  assert.deepEqual(result, [
    {id: 'tools', name: null, entries: ['drive', 'settings']},
    {id: 'home', name: null, entries: ['history', 'home']}
  ]);
  assert.deepEqual(defaults, initial);
  assert.equal(moveGroup(defaults, 'home', -1), defaults);
  assert.equal(moveGroup(defaults, 'tools', 0.5), defaults);
  assert.equal(moveEntry(defaults, 'drive', 'home', 3), defaults);
  assert.equal(moveEntry(defaults, 'drive', 'missing', 0), defaults);
  assert.equal(moveEntry(defaults, 'missing', 'tools', 0), defaults);
});

test('custom names and removed empty categories survive reload until reset', () => {
  const storage = memoryStorage();
  const added = addGroup(defaults, '  常用  ');
  assert.equal(added[2].name, '常用');
  const renamed = renameGroup(added, added[2].id, 'Work');
  const moved = moveEntry(renamed, 'settings', renamed[2].id, 0);
  assert.equal(removeGroup(moved, renamed[2].id), moved);
  const edited = removeGroup(moved, 'tools');
  saveSidebar(edited, storage);
  assert.deepEqual(loadSidebar(defaults, storage), edited);
  const updated = structuredClone(defaults);
  updated[1].entries.push('new-tool');
  assert.deepEqual(loadSidebar(updated, storage), [
    ...edited, {id: 'tools', name: null, entries: ['new-tool']}
  ]);
  saveSidebar(defaults, storage);
  assert.deepEqual(loadSidebar(defaults, storage), defaults);
});

test('invalid names are rejected and custom IDs remain distinct after deletion', () => {
  for (const value of [null, 7, ' ', 'a'.repeat(49), 'a\nb', 'a\u202eb']) {
    assert.equal(addGroup(defaults, value), defaults);
    assert.equal(renameGroup(defaults, 'home', value), defaults);
  }
  const added = addGroup(addGroup(defaults, 'One'), 'Two');
  const result = addGroup(removeGroup(added, added[2].id), 'Three');
  assert.equal(new Set(result.map(group => group.id)).size, result.length);
});

test('unknown and duplicate entries disappear and missing tools return exactly once', () => {
  const storage = memoryStorage(JSON.stringify([
    null,
    {id: 'custom-1', name: 'Saved', entries: ['drive', 'drive', 'unknown', {}]},
    {id: 'custom-1', name: 'Duplicate', entries: ['history']},
    {id: 'home', name: ' ', entries: ['drive', 'home']},
    {id: 'custom-2', name: '', entries: ['settings']},
    {id: '__proto__', name: 'Invalid', entries: ['settings']},
    {id: 'tools', entries: null}
  ]));
  assert.deepEqual(loadSidebar(defaults, storage), [
    {id: 'custom-1', name: 'Saved', entries: ['drive']},
    {id: 'home', name: null, entries: ['home', 'history']},
    defaults[1]
  ]);
});

test('unavailable or corrupt storage falls back to independent defaults and failed saves throw', () => {
  const unavailable = {
    getItem() { throw new Error('Unavailable'); },
    setItem() { throw new Error('Unavailable'); }
  };
  for (const storage of [unavailable, memoryStorage('{'), memoryStorage('{}'), memoryStorage(' '.repeat(300000))]) {
    const result = loadSidebar(defaults, storage);
    assert.deepEqual(result, defaults);
    assert.notEqual(result[0].entries, defaults[0].entries);
  }
  assert.throws(() => saveSidebar(defaults, unavailable), /Unavailable/);
});
