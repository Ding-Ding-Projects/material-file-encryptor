import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createBootstrapStore} from '../src/main/data-folders/bootstrap.js';
import {chooseProfileFolder} from '../src/main/data-folders/startup.js';

async function setup(pending = true) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-startup-'));
  const defaultFolder = path.join(root, 'default');
  await fs.mkdir(defaultFolder);
  await fs.writeFile(path.join(defaultFolder, 'preferences.json'), '{"live":true}');
  const target = path.join(root, 'chosen');
  const store = createBootstrapStore({folder: path.join(root, 'bootstrap')});
  if (pending) await store.write({...(await store.read()), pending: {to: target, mode: 'move', from: null, requestedAt: 1}});
  const events = [];
  const hooks = (lock = true) => ({store, defaultFolder, setUserData: folder => events.push(['path', folder]), requestLock: () => { events.push(['lock']); return lock; }, releaseLock: () => events.push(['release'])});
  return {root, defaultFolder, target, store, events, hooks};
}

test('a second launch that cannot take the lock copies nothing and leaves the pending move untouched', async () => {
  const {defaultFolder, target, store, events, hooks} = await setup();
  const result = await chooseProfileFolder(hooks(false));
  assert.equal(result.folder, defaultFolder);
  assert.equal(result.deferred, true);
  assert.equal(existsSync(target), false, 'no copy of a live profile');
  const state = await store.read();
  assert.equal(state.pending.to, target);
  assert.equal(state.profileFolder, null);
  assert.deepEqual(events, [['path', defaultFolder], ['lock']]);
});

test('the instance that obtains the lock applies the move once and releases the lock before the final request', async () => {
  const {defaultFolder, target, store, events, hooks} = await setup();
  const result = await chooseProfileFolder(hooks(true));
  assert.equal(result.folder, target);
  assert.equal(result.moved, true);
  assert.equal(await fs.readFile(path.join(target, 'preferences.json'), 'utf8'), '{"live":true}');
  assert.equal((await store.read()).pending, null);
  assert.deepEqual(events, [['path', defaultFolder], ['lock'], ['path', target], ['release']]);
  // A later start has nothing pending, so it takes no lock here and does not copy again.
  events.length = 0;
  const again = await chooseProfileFolder(hooks(true));
  assert.equal(again.folder, target);
  assert.deepEqual(events, [['path', target]]);
});

test('the lock is released even when the move fails, and the old folder stays live', async () => {
  const {defaultFolder, store, events, hooks} = await setup();
  const failing = async () => { throw new Error('unexpected'); };
  await assert.rejects(chooseProfileFolder({...hooks(true), resolve: failing}));
  assert.deepEqual(events.at(-1), ['release']);
  assert.equal((await store.read()).pending !== null, true);
  assert.equal(existsSync(defaultFolder), true);
});

test('without a pending move no lock is requested here', async () => {
  const {defaultFolder, events, hooks} = await setup(false);
  const result = await chooseProfileFolder(hooks(false));
  assert.equal(result.folder, defaultFolder);
  assert.deepEqual(events, [['path', defaultFolder]]);
});

test('an installer lifecycle run never applies a pending move', async () => {
  const {target, events, hooks} = await setup();
  const result = await chooseProfileFolder({...hooks(true), lockAllowed: false});
  assert.equal(result.deferred, true);
  assert.equal(existsSync(target), false);
  assert.equal(events.some(item => item[0] === 'lock'), false);
});

test('a pending move starts from the chosen folder when one is already live', async () => {
  const {root, store, events, hooks} = await setup(false);
  const live = path.join(root, 'live'); await fs.mkdir(live);
  const next = path.join(root, 'next');
  await store.write({...(await store.read()), profileFolder: live, pending: {to: next, mode: 'move', from: live, requestedAt: 1}});
  const result = await chooseProfileFolder(hooks(false));
  assert.equal(result.folder, live);
  assert.deepEqual(events[0], ['path', live]);
});
