import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {startupUnlockRequests} from '../src/main/startup-unlock.js';

const saved = {storageDir: 'D:\Labs\e\storage', cacheDir: 'D:\Labs\e\cache', driveLetter: 'E:', driveName: 'Personal vault', transport: 'folder', autoUnlock: true};

test('startup unlock keeps the name the primary drive was created with', () => {
  const requests = startupUnlockRequests(saved);
  assert.equal(requests.unlock.driveName, 'Personal vault');
  assert.equal(requests.mount.driveName, 'Personal vault');
  assert.equal(requests.unlock.storageDir, saved.storageDir);
  assert.equal(requests.mount.driveLetter, 'E:');
});

test('startup unlock falls back to the default name only when no valid name is saved', () => {
  assert.equal(startupUnlockRequests({...saved, driveName: undefined}).mount.driveName, 'Material Files');
  assert.equal(startupUnlockRequests({...saved, driveName: 'bad:name'}).unlock.driveName, 'Material Files');
});

test('the desktop process sends both startup unlock requests with the saved drive name', () => {
  const source = fs.readFileSync(new URL('../src/main/main.js', import.meta.url), 'utf8');
  assert.match(source, /backend\('autoUnlock', startup\.unlock\)/);
  assert.match(source, /backend\('mount', startup\.mount\)/);
  assert.doesNotMatch(source, /backend\('autoUnlock', \{/);
});
