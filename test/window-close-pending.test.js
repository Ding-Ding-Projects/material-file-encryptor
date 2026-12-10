import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { createWindowCloseHandler } from '../src/main/window-close.js';
import { VaultSessions } from '../src/main/vault-sessions.js';

const event = () => ({ prevented: false, preventDefault() { this.prevented = true; } });
const settle = () => new Promise(resolve => setImmediate(resolve));

test('a pending drive operation keeps the window visible and does not stack close prompts', async () => {
  const calls = []; let busy = true, release;
  const waiting = new Promise(resolve => { release = resolve; });
  const close = createWindowCloseHandler({
    isShuttingDown: () => false, isTestMode: () => false, liveServers: () => [], isBusy: () => busy,
    showWindow: () => calls.push('show'), hideWindow: () => calls.push('hide'),
    askBusyChoice: async () => { calls.push('prompt'); await waiting; },
    askChoice: async () => 'cancel', quit: async () => calls.push('quit'),
  });
  const first = event(), second = event(); close(first); close(second); await settle();
  assert.equal(first.prevented, true); assert.equal(second.prevented, true);
  assert.deepEqual(calls, ['show', 'prompt']);
  release(); await settle();
  assert.deepEqual(calls, ['show', 'prompt', 'show']);
  busy = false; const after = event(); close(after); await settle();
  assert.equal(after.prevented, true); assert.equal(calls.at(-1), 'hide');
  assert.equal(calls.includes('quit'), false);
});

test('an unavailable busy check or prompt keeps the window open', async () => {
  const calls = [];
  const close = createWindowCloseHandler({
    isShuttingDown: () => false, isTestMode: () => false, liveServers: () => [],
    isBusy: () => { throw Error('unavailable'); }, showWindow: () => calls.push('show'),
    hideWindow: () => calls.push('hide'), askBusyChoice: async () => { throw Error('unavailable'); },
    askChoice: async () => 'cancel', quit: async () => calls.push('quit'),
  });
  const e = event(); close(e); await settle();
  assert.equal(e.prevented, true); assert.deepEqual(calls, ['show', 'show']);
});

test('the close request does not count itself as foreground work, but real work still blocks it', async () => {
  const sessions = new VaultSessions({ initialState: { locked: true, mounted: false }, initialPreferences: {}, cacheRoot: () => '' });
  const calls = []; let registryPending = false;
  const close = createWindowCloseHandler({
    isShuttingDown: () => false, isTestMode: () => false, liveServers: () => [],
    isBusy: () => registryPending || sessions.switching || sessions.foreground > 0,
    showWindow: () => {}, hideWindow: () => calls.push('hide'), askBusyChoice: async () => calls.push('busy'),
    askChoice: async () => 'cancel', quit: async () => calls.push('quit'),
  });
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const start = source.indexOf('async function request('), end = source.indexOf('async function dispatchRequest(', start);
  assert.ok(start >= 0 && end > start);
  const request = vm.runInNewContext(`${source.slice(start, end)}\nrequest`, {
    vaultSessions: sessions, validateRequest: (_method, params) => params,
    dispatchRequest: async () => close(event()),
  });
  await request('windowControl', { action: 'close' }, {}, 'main'); await settle();
  assert.deepEqual(calls.splice(0), ['hide']);
  let release; const pending = sessions.run(() => new Promise(resolve => { release = resolve; }));
  await request('windowControl', { action: 'close' }, {}, 'main'); await settle();
  assert.deepEqual(calls.splice(0), ['busy']);
  release(); await pending; await settle();
  registryPending = true;
  await request('windowControl', { action: 'close' }, {}, 'main'); await settle();
  assert.deepEqual(calls.splice(0), ['busy']);
  registryPending = false;
  await assert.rejects(request('windowControl', { action: 'close' }, {}, 'stale'), /selected vault changed/);
  assert.deepEqual(calls, []);
});
