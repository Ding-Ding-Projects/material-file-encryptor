import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveMessage, timelineDots} from '../src/renderer/features/shell/archive-pages.js';
import {listBytes, listWhen} from '../src/renderer/features/share/model.js';

test('archive message names the locked, empty and no-match states the boards draw', () => {
  assert.equal(archiveMessage('history', {state: 'locked', total: 5, shown: 5}).icon, 'lock');
  assert.equal(archiveMessage('history', {state: 'ready', total: 0, shown: 0}).title.en, 'No saved versions yet');
  assert.equal(archiveMessage('recycle', {state: 'ready', total: 0, shown: 0}).title.en, 'The Recycle Bin is empty');
  assert.equal(archiveMessage('recycle', {state: 'ready', total: 4, shown: 0}).icon, 'search');
  assert.equal(archiveMessage('history', {state: 'ready', total: 4, shown: 4}).title, null);
});

test('timeline dots run oldest to newest and enlarge the chosen version, or the latest when none is chosen', () => {
  const rows = [
    {id: 'b', timestampUtc: '2026-12-02T18:40:00Z'},
    {id: 'a', timestampUtc: '2026-11-21T08:02:00Z'},
    {id: 'c', timestampUtc: '2026-12-04T08:40:00Z'},
    {id: 'x', timestampUtc: 'not a date'}
  ];
  const none = timelineDots(rows, null);
  assert.deepEqual(none.map(dot => dot.id), ['a', 'b', 'c']);
  assert.deepEqual(none.map(dot => dot.large), [false, false, true]);
  assert.ok(none.every(dot => !dot.selected));
  const chosen = timelineDots(rows, 'a');
  assert.deepEqual(chosen.map(dot => [dot.large, dot.selected]), [[true, true], [false, false], [false, false]]);
  assert.deepEqual(timelineDots(rows, 'missing').map(dot => dot.large), [false, false, true]);
  assert.deepEqual(timelineDots(null, null), []);
});

test('shared files list uses the drive list units and readable dates', () => {
  assert.equal(listBytes(812e6), '812 MB');
  assert.equal(listBytes(2.4e6), '2.4 MB');
  assert.equal(listBytes(88e3), '88 KB');
  assert.equal(listBytes(512), '512 B');
  assert.equal(listBytes(-1), '');
  const now = Date.parse('2026-12-04T12:00:00');
  assert.equal(listWhen('2026-12-04T09:30:00', {now}), 'Today, 09:30');
  assert.equal(listWhen('2026-11-28T10:00:00', {now}), '28 Nov 2026');
  assert.equal(listWhen('nonsense', {now}), '');
});
