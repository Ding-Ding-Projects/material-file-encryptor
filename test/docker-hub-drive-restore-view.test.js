import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreView, formatDuration, formatCount } from '../src/renderer/features/docker-hub-drive/model.js';

const MiB = 1024 * 1024;
const downloading = (extra = {}) => ({ phase: 'downloading', startedAt: 0, phaseStartedAt: 2000, totalFiles: 400, totalBytes: 100 * MiB, completedFiles: 100, receivedBytes: 25 * MiB, ...extra });

test('nothing is invented before the file list arrives', () => {
  const view = restoreView(null, 10_000);
  assert.equal(view.phase, 'reading');
  assert.deepEqual([view.fraction, view.percent, view.bytesPerSecond, view.secondsLeft, view.elapsed], [null, null, null, null, null]);
});

test('speed and time left follow the download, counting each file as a request', () => {
  const view = restoreView(downloading(), 12_000);
  assert.equal(view.percent, 25);
  assert.equal(view.bytesPerSecond, 2.5 * MiB);
  assert.equal(view.filesPerSecond, 10);
  assert.equal(view.secondsLeft, 30);
  assert.equal(view.elapsed, 12);
  assert.equal(view.manySmallFiles, true);
});

test('the first seconds give no speed or time left', () => {
  const view = restoreView(downloading(), 3000);
  assert.deepEqual([view.bytesPerSecond, view.secondsLeft], [null, null]);
});

test('checking has no measurable length and writing counts files', () => {
  assert.equal(restoreView(downloading({ phase: 'checking' }), 20_000).percent, null);
  const writing = restoreView(downloading({ phase: 'writing', writtenFiles: 300 }), 20_000);
  assert.deepEqual([writing.percent, writing.secondsLeft], [75, null]);
});

test('durations and counts read plainly', () => {
  assert.equal(formatDuration(9), '0:09');
  assert.equal(formatDuration(252), '4:12');
  assert.equal(formatDuration(3909), '1:05:09');
  assert.equal(formatCount(2980), '2,980');
});
