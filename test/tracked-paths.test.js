import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

// Windows cannot check out a file whose name contains a backslash or a reserved character, and one such file stops
// every Windows build and release. This catches a stray test leftover before it is pushed.
test('every tracked path can be checked out on Windows', () => {
  const files = execFileSync('git', ['ls-files', '-z'], {encoding: 'utf8'}).split('\0').filter(Boolean);
  const bad = files.filter(file => /[\\:*?"<>|]/.test(file) || file.split('/').some(part => /[. ]$/.test(part) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)));
  assert.deepEqual(bad, []);
});
