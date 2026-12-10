import test from 'node:test';
import assert from 'node:assert/strict';
import { createWindowCloseHandler } from '../src/main/window-close.js';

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
