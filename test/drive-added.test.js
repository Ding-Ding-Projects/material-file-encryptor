import test from 'node:test';
import assert from 'node:assert/strict';
import {formatAdded} from '../src/renderer/features/shell/drive-added.js';
import {sortFiles} from '../src/renderer/features/shell/folder-tree.js';
import {cantonese} from '../src/renderer/i18n.js';

test('drive additions show Toronto dates in 24-hour time through midnight and the fall transition', () => {
  assert.equal(formatAdded('2026-01-01T04:10:00.1234567Z'), '2025-12-31 23:10 EST');
  assert.equal(formatAdded('2026-07-01T04:01:00+00:00'), '2026-07-01 00:01 EDT');
  assert.equal(formatAdded('2026-11-01T05:15:00Z'), '2026-11-01 01:15 EDT');
  assert.equal(formatAdded('2026-11-01T06:15:00Z'), '2026-11-01 01:15 EST');
});

test('missing, invalid and unzoned dates stay unknown', () => {
  for (const value of [null, undefined, '', 0, false, 'invalid', '2026-01-01T01:23:45', '2026-02-30T00:00:00Z'])
    assert.equal(formatAdded(value), null);
  assert.equal(cantonese['Added to drive'], '加入磁碟時間');
  assert.equal(cantonese.Unknown, '未知');
});

test('Added sorts by instant independently of Modified, with unknown values last in either order', () => {
  const files = [
    {path:'old', modified:'2026-12-12T01:00:00Z', addedUtc:'2026-11-01T05:15:00Z'},
    {path:'legacy', modified:'2025-01-01T00:00:00Z'},
    {path:'bad', addedUtc:'invalid'},
    {path:'new', modified:'2025-09-01T03:00:00Z', addedUtc:'2026-11-01T06:15:00Z'}
  ];
  const names = direction => sortFiles(files, {key:'added', direction}).map(file => file.path);
  assert.deepEqual(names('asc'), ['old','new','bad','legacy']);
  assert.deepEqual(names('desc'), ['new','old','bad','legacy']);
  assert.equal(files[0].path, 'old');
});
