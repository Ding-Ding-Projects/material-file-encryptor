// The text of a file row: the name, its folder on a second line, and a short 24-hour time.
import test from 'node:test';
import assert from 'node:assert/strict';
import {splitFilePath, shortWhen} from '../src/renderer/features/shell/file-row-text.js';

test('a path splits into the file name and its folder', () => {
  assert.deepEqual(splitFilePath('Finance/2026/Budget forecast.xlsx'), {name: 'Budget forecast.xlsx', folder: 'Finance/2026'});
  assert.deepEqual(splitFilePath('Meeting notes.md'), {name: 'Meeting notes.md', folder: ''});
  assert.deepEqual(splitFilePath('Contracts\\Supplier contract.docx'), {name: 'Supplier contract.docx', folder: 'Contracts'});
  assert.deepEqual(splitFilePath('Trailing/'), {name: 'Trailing/', folder: ''}, 'a path ending in a separator is shown whole');
  assert.deepEqual(splitFilePath(null), {name: '', folder: ''});
});

test('times read Today, Yesterday, a day and month, and a year only when it differs', () => {
  const now = new Date(2026, 11, 1, 15, 0);
  assert.equal(shortWhen(new Date(2026, 11, 1, 13, 42), {now}), 'Today 13:42');
  assert.equal(shortWhen(new Date(2026, 10, 30, 16, 20), {now}), 'Yesterday 16:20');
  assert.equal(shortWhen(new Date(2026, 10, 2, 9, 5), {now}), '2 Nov 09:05');
  assert.equal(shortWhen(new Date(2025, 0, 9, 23, 1), {now}), '9 Jan 2025 23:01');
  assert.equal(shortWhen(new Date(2026, 11, 1, 8, 0), {now, language: 'yue'}), '今日 08:00');
  assert.equal(shortWhen(new Date(2026, 10, 2, 9, 5), {now, language: 'yue'}), '11月2日 09:05');
  assert.equal(shortWhen('not a date', {now}), '');
});
