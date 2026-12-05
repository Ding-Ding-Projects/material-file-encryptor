// Quick access: the persisted list of files pinned from the file row menu and listed on Home.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuickAccess, quickAccessName, QUICK_ACCESS_KEY} from '../src/renderer/features/quick-access/store.js';

const memoryStorage = () => { const data = new Map(); return {getItem: key => data.has(key) ? data.get(key) : null, setItem: (key, value) => data.set(key, String(value)), data}; };
const holiday = {sessionId: 'e', fileId: 'f1', path: 'Holiday 2026.mp4', driveName: 'Personal vault', driveLetter: 'E:'};

test('pinning stores the file and a new store reads it back', () => {
  const storage = memoryStorage();
  const store = createQuickAccess({storage, now: () => 1000});
  assert.equal(store.has(holiday), false);
  assert.equal(store.set(holiday, true), true);
  assert.equal(store.has(holiday), true);
  const saved = JSON.parse(storage.getItem(QUICK_ACCESS_KEY));
  assert.equal(saved.version, 1);
  assert.deepEqual(saved.items, [{...holiday, pinnedAt: 1000}]);
  const again = createQuickAccess({storage});
  assert.equal(again.has({sessionId: 'e', fileId: 'f1'}), true, 'the pin survives a restart');
  assert.equal(quickAccessName(again.list()[0]), 'Holiday 2026.mp4');
});

test('unpinning removes only that file and tells listeners', () => {
  const storage = memoryStorage();
  const store = createQuickAccess({storage});
  store.set(holiday, true);
  store.set({...holiday, fileId: 'f2', path: 'Notes.md'}, true);
  const seen = [];
  const stop = store.subscribe(list => seen.push(list.map(item => item.fileId)));
  assert.equal(store.set(holiday, false), false);
  assert.deepEqual(store.list().map(item => item.fileId), ['f2']);
  assert.deepEqual(seen, [['f2']]);
  stop();
  store.set(holiday, true);
  assert.equal(seen.length, 1, 'a removed listener is not called');
});

test('pinning twice keeps one entry and the same file on another drive is separate', () => {
  const store = createQuickAccess({storage: memoryStorage()});
  store.set(holiday, true);
  store.set(holiday, true);
  store.set({...holiday, sessionId: 'f'}, true);
  assert.equal(store.list().length, 2);
});

test('a renamed file keeps its pin with the new path; a missing one is never dropped silently', () => {
  const store = createQuickAccess({storage: memoryStorage()});
  store.set(holiday, true);
  store.reconcile('e', [{id: 'f1', path: 'Videos/Holiday 2026.mp4'}]);
  assert.equal(store.list()[0].path, 'Videos/Holiday 2026.mp4');
  store.reconcile('e', []);
  assert.equal(store.list().length, 1);
});

test('broken or hostile storage never breaks the menu', () => {
  const storage = memoryStorage();
  storage.setItem(QUICK_ACCESS_KEY, '{not json');
  assert.deepEqual(createQuickAccess({storage}).list(), []);
  storage.setItem(QUICK_ACCESS_KEY, JSON.stringify({version: 1, items: [{sessionId: '', fileId: 'x'}, 'nope', {...holiday}]}));
  assert.deepEqual(createQuickAccess({storage}).list().map(item => item.fileId), ['f1']);
  const failing = {getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }};
  const store = createQuickAccess({storage: failing});
  assert.equal(store.set(holiday, true), true, 'the pin still applies for this session when saving fails');
  assert.throws(() => store.set({sessionId: 'e'}, true), /cannot be pinned/);
});
