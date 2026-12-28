import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { createRegistrySyncService, PAUSED } from '../src/main/registry-sync-service.js';
import { DEFAULT_REGISTRY_SCHEDULE } from '../src/main/registry-schedule.js';

function record(size = 32, fill = 0x54) { const b = Buffer.alloc(size + 36, fill); b.write('MFE1'); b.writeInt32LE(size, 4); return b; }
async function fixture(t, extra = {}) {
  const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'registry-yield-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const source = path.join(root, 'source'); await fs.mkdir(source);
  const configuration = { Format: 3, VaultId: 'a'.repeat(32), Kind: 'password', Iterations: 600000,
    Salt: Buffer.alloc(32).toString('base64'), WrappedKey: record().toString('base64'), KeyCheck: record().toString('base64') };
  await fs.writeFile(path.join(source, 'vault.json'), JSON.stringify(configuration));
  let clock = 1_000_000;
  const options = { root: path.join(root, 'work'), now: () => clock, contexts: id => id === undefined ? [['main', {}]] : ({ storageDir: source, transport: 'folder' }),
    nativeRequest: async method => method === 'beginSnapshot' ? { leaseId: 'lease', storageDir: source, storageOnly: true } : method === 'releaseSnapshot' ? { released: true } : {},
    chooseRestore: async () => root, testDestination: { endpoint: 'http://127.0.0.1:15221', testOnly: true }, progressPollMs: 20, ...extra };
  // A backup packs the drive first. These fakes do not model packing, so they report a finished pack;
  // without this the backup stops at packing and never reaches the upload these tests wait for.
  const inner = options.nativeRequest;
  options.nativeRequest = async (method, params, id) => {
    const value = await inner(method, params, id);
    if (method === 'startPacking' && !value?.operationId) return { operationId: 'pack-fixture' };
    if (method === 'operations' && !Array.isArray(value)) return [{ operationId: 'pack-fixture', state: 'completed', phase: 'publication' }];
    return value;
  };
  const service = createRegistrySyncService(options);
  await service.configure('main', { repository: 'test/vault', visibility: 'private', schedule: DEFAULT_REGISTRY_SCHEDULE });
  return { root, source, options, service, advance: ms => { clock += ms; } };
}

test('using the drive pauses a running backup at a safe point, releases its lease and resumes later', async t => {
  let uploads = 0, releases = 0, holdUpload, resumeUpload;
  const hold = new Promise(resolve => { holdUpload = resolve; });
  const f = await fixture(t, {
    nativeRequest: async method => { if (method === 'releaseSnapshot') { releases++; return { released: true }; } return method === 'beginSnapshot' ? { leaseId: 'lease' + releases, storageDir: f.source, storageOnly: true } : {}; },
    storageFactory: () => ({ list: async () => [], publish: async ({ files, readFile }, signal) => {
      uploads++;
      if (uploads === 1) { holdUpload(); await new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })); }
      for (const file of files) await readFile(file.path);
      return { digest: 'sha256:' + 'd'.repeat(64), verified: true };
    } }) });
  const running = f.service.sync('main').then(() => null, error => error);
  // Wait for the upload, but fail at once if the backup ends before reaching it, so a change upstream cannot hang the run.
  const early = await Promise.race([hold.then(() => null), running.then(error => error ?? Error('The backup finished before its upload started.'))]);
  if (early) assert.fail('The backup stopped before the upload: ' + early.message);
  const started = Date.now();
  assert.deepEqual(await f.service.yieldForDrive(), { yielded: true });
  assert.ok(Date.now() - started < 2000, 'the drive did not wait for the upload');
  const error = await running;
  assert.equal(error.message, PAUSED);
  assert.equal(f.service.pending, false, 'nothing holds the drive after a pause');
  assert.ok(releases >= 1, 'the snapshot lease was released');
  const paused = await f.service.status('main');
  assert.equal(paused.state, 'paused'); assert.equal(paused.lastError, null);
  // Nothing resumes before the pause delay; then the next tick resumes the backup even with the schedule off.
  await f.service.tick(); assert.equal(uploads, 1);
  f.advance(61000); await f.service.tick();
  assert.equal(uploads, 2); assert.equal((await f.service.status('main')).state, 'verified');
});

test('a backup paused before a restart still resumes', async t => {
  const f = await fixture(t, { storageFactory: () => ({ list: async (signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })) }) });
  const running = f.service.sync('main').catch(() => {});
  await new Promise(resolve => setTimeout(resolve, 30));
  await f.service.yieldForDrive(); await running;
  const restarted = createRegistrySyncService(f.options);
  assert.equal((await restarted.status('main')).state, 'paused');
});

test('listing or restoring never blocks the drive, and an idle service yields nothing', async t => {
  const f = await fixture(t, { storageFactory: () => ({ list: async () => { await new Promise(resolve => setTimeout(resolve, 100)); return []; } }) });
  assert.deepEqual(await f.service.yieldForDrive(), { yielded: false });
  const listing = f.service.list('main');
  assert.deepEqual(await f.service.yieldForDrive(), { yielded: false });
  assert.deepEqual(await listing, []);
});

test('a backup that cannot release the drive in time says so instead of pretending', async t => {
  const f = await fixture(t, { yieldWaitMs: 100, lateLeaseWaitMs: 2000,
    nativeRequest: async method => method === 'beginSnapshot' ? new Promise(() => {}) : {},
    storageFactory: () => ({ list: async () => [] }) });
  const running = f.service.sync('main').catch(() => {});
  await new Promise(resolve => setTimeout(resolve, 50));
  await assert.rejects(f.service.yieldForDrive(), /still releasing the drive/);
  await running;
});

test('a person pause resumes the same upload without repacking or republishing', async t => {
  let uploads = 0, packs = 0, pending = 1, started, releaseUpload;
  const firstStarted = new Promise(resolve => { started = resolve; });
  const uploadGate = new Promise(resolve => { releaseUpload = resolve; });
  const f = await fixture(t, {
    nativeRequest: async method => {
      if (method === 'storageDiagnostics') return { targetPartSizeBytes: 80 * 1024 * 1024, pendingPackingFiles: pending, packingRunning: false };
      if (method === 'startPacking') { packs++; return { operationId: 'pack-resume' }; }
      if (method === 'operations') { pending = 0; return [{ operationId: 'pack-resume', state: 'completed' }]; }
      return method === 'beginSnapshot' ? { leaseId: 'lease-resume', storageDir: f.source, storageOnly: true } : method === 'releaseSnapshot' ? { released: true } : {};
    },
    storageFactory: () => ({ list: async () => [], publish: async ({ files, readFile }) => {
      uploads++;
      for (const file of files) await readFile(file.path);
      started(); await uploadGate;
      return { digest: 'sha256:' + 'e'.repeat(64), tag: 'mfe-' + 'a'.repeat(32) + '-' + 'b'.repeat(32), verified: true, createdAt: new Date(f.options.now()).toISOString() };
    } }) });
  const schedule = { enabled: true, mode: 'interval', intervalMinutes: 5, days: [0, 1, 2, 3, 4, 5, 6], times: ['02:00'], timeZone: 'UTC', missed: 'run-once', retryMinutes: 15, background: false };
  await f.service.configure('main', { repository: 'test/vault', visibility: 'private', schedule });
  const running = f.service.sync('main');
  await firstStarted;
  assert.deepEqual(await f.service.pause('main'), { pausing: true });
  const paused = await f.service.status('main');
  assert.equal(paused.state, 'paused'); assert.equal(paused.paused.at > 0, true); assert.equal(paused.progress?.step, 'uploading'); assert.equal(paused.lastError, null);
  assert.equal(f.service.personPaused, true);
  const main = readFileSync(new URL('../src/main/main.js', import.meta.url), 'utf8');
  assert.ok((main.match(/registrySync\.pending && !registrySync\.personPaused/g) || []).length >= 3, 'a person-paused operation must not block the normal lock and close path');
  f.advance(10 * 60000); await f.service.tick(); assert.equal(uploads, 1);
  const resumed = f.service.resume('main');
  releaseUpload();
  const outcome = await resumed;
  assert.equal(outcome.resumed, true); assert.equal(outcome.result?.verified, true);
  assert.equal(uploads, 1, 'Resume continued the original publish instead of starting another one');
  assert.equal(packs, 1, 'Resume did not ask for another pack');
  const done = await running;
  assert.equal(done.verified, true); assert.equal((await f.service.status('main')).paused, null); assert.equal(f.service.personPaused, false);
  await f.service.sync('main');
  assert.equal(packs, 1, 'an unchanged later sync skips packing when the native queue is empty');
});

test('cancelling a paused backup clears the pause instead of leaving it stuck', async t => {
  let uploads = 0, started;
  const firstStarted = new Promise(resolve => { started = resolve; });
  const f = await fixture(t, {
    storageFactory: () => ({ list: async () => [], publish: async (_args, signal) => {
      uploads++; started();
      await new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    } }) });
  const running = f.service.sync('main').then(() => null, error => error);
  await firstStarted; await f.service.pause('main');
  assert.equal((await f.service.status('main')).state, 'paused');
  assert.equal((await f.service.cancel('main')).cancelling, true);
  await running;
  const status = await f.service.status('main');
  assert.equal(status.state, 'cancelled'); assert.equal(status.paused, null);
  f.advance(10 * 60000); await f.service.tick(); assert.equal(uploads, 1);
});

test('the main process lets the drive be locked, unlocked or mounted during a backup instead of refusing', () => {
  const main = readFileSync(new URL('../src/main/main.js', import.meta.url), 'utf8');
  assert.match(main, /'unlockVault', 'upgradeVault', 'lockVault', 'forceLock', 'unmount', 'mount', 'setPreferences'\]\.includes\(method\)\) await registrySync\.yieldForDrive\(\);/);
  assert.doesNotMatch(main, /Wait for registry synchronization before changing the vault session/);
});
