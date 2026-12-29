import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createBandwidthLimiter, validateBandwidthSettings, installBandwidthFetch, resetBandwidthForTests, saveBandwidthSettings, loadBandwidthSettings, bandwidthStatus } from '../src/main/bandwidth-limiter.js';

test('bandwidth settings accept only bounded whole KB/s values', () => {
  assert.deepEqual(validateBandwidthSettings({ uploadKbps: 0, downloadKbps: 1024 }), { uploadKbps: 0, downloadKbps: 1024 });
  for (const value of [null, {}, { uploadKbps: -1, downloadKbps: 0 }, { uploadKbps: 1.5, downloadKbps: 0 }, { uploadKbps: 0, downloadKbps: 1048577 }, { uploadKbps: 0, downloadKbps: 0, extra: 1 }]) assert.throws(() => validateBandwidthSettings(value));
});

test('the limiter schedules upload and download independently', async () => {
  let now = 0; const waits = [];
  const limiter = createBandwidthLimiter({ now: () => now, sleep: async ms => { waits.push(ms); } });
  limiter.configure({ uploadKbps: 10, downloadKbps: 20 });
  await limiter.consume('upload', 2048); await limiter.consume('upload', 1024);
  await limiter.consume('download', 4096); await limiter.consume('download', 0);
  assert.deepEqual(waits, [200, 300, 200]);
  now = 1000;
  await limiter.consume('upload', 1024);
  assert.deepEqual(waits, [200, 300, 200, 100]);
});

test('changing a limit wakes an old wait instead of leaving it stuck', async () => {
  let calls = 0;
  const limiter = createBandwidthLimiter({ sleep: () => ++calls === 1 ? new Promise(() => {}) : Promise.resolve() });
  limiter.configure({ uploadKbps: 1, downloadKbps: 0 });
  const waiting = limiter.consume('upload', 1024 * 1024);
  limiter.configure({ uploadKbps: 1024, downloadKbps: 0 });
  await waiting;
  await limiter.consume('upload', 1024);
  assert.equal(calls, 2);
});

test('fetch throttles request bytes and every response chunk without changing the payload', async () => {
  const waits = [];
  const limiter = createBandwidthLimiter({ now: () => 0, sleep: async ms => { waits.push(ms); } });
  limiter.configure({ uploadKbps: 1024, downloadKbps: 4 });
  let called = 0;
  const base = async () => {
    called++;
    return new Response(new ReadableStream({ start(controller) { controller.enqueue(Buffer.from('ab')); controller.enqueue(Buffer.from('cd')); controller.close(); } }), { status: 201, headers: { 'x-test': 'ok' } });
  };
  const response = await limiter.throttleFetch(base)('https://example.invalid/upload', { method: 'POST', body: Buffer.alloc(1024) });
  assert.equal(response.status, 201); assert.equal(response.headers.get('x-test'), 'ok');
  assert.equal(await response.text(), 'abcd'); assert.equal(called, 1);
  assert.deepEqual(waits, [0.9765625, 0.48828125, 0.9765625]);
});

test('bandwidth settings persist with their version and reload correctly', async t => {
  resetBandwidthForTests();
  const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'mfe-bandwidth-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'bandwidth.json');
  await loadBandwidthSettings(file);
  await saveBandwidthSettings({ uploadKbps: 64, downloadKbps: 256 });
  const saved = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.deepEqual(saved, { version: 1, uploadKbps: 64, downloadKbps: 256 });
  assert.deepEqual(await loadBandwidthSettings(file), { uploadKbps: 64, downloadKbps: 256 });
  assert.equal(bandwidthStatus().error, null);
  resetBandwidthForTests();
});

test('a damaged saved file stays explicit and does not prevent startup', async t => {
  resetBandwidthForTests();
  const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'mfe-bandwidth-bad-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'bandwidth.json');
  await fs.writeFile(file, '{not json');
  assert.deepEqual(await loadBandwidthSettings(file), { uploadKbps: 0, downloadKbps: 0 });
  assert.match(bandwidthStatus().error, /could not be read/);
  resetBandwidthForTests();
});

test('the global fetch wrapper installs once and keeps the original fetch available', async () => {
  resetBandwidthForTests();
  const target = { fetch: async () => new Response('ok') }, original = target.fetch;
  const wrapped = installBandwidthFetch(target);
  assert.equal(target.fetch, wrapped);
  assert.equal(installBandwidthFetch(target), wrapped);
  assert.equal(wrapped.bandwidthOriginalFetch, original);
  assert.equal(await (await target.fetch('https://example.invalid')).text(), 'ok');
  resetBandwidthForTests();
});
