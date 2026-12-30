import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRegistrySyncService } from '../src/main/registry-sync-service.js';
import { createRegistryStorage } from '../src/main/registry-storage.js';
import { DEFAULT_REGISTRY_SCHEDULE } from '../src/main/registry-schedule.js';
import { progressView, formatBytes, formatDuration, formatDurationLong, formatTimestamp, SLOW_AFTER_MS } from '../src/renderer/features/storage-maintenance/registry-progress.js';

function record(size = 32, fill = 0x54) { const b = Buffer.alloc(size + 36, fill); b.write('MFE1'); b.writeInt32LE(size, 4); return b; }
async function fixture(t, extra = {}) {
  const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'registry-progress-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const source = path.join(root, 'source'), work = path.join(root, 'work'); await fs.mkdir(source);
  const configuration = { Format: 3, VaultId: 'a'.repeat(32), Kind: 'password', Iterations: 600000,
    Salt: Buffer.alloc(32).toString('base64'), WrappedKey: record().toString('base64'), KeyCheck: record().toString('base64') };
  await fs.writeFile(path.join(source, 'vault.json'), JSON.stringify(configuration));
  const requests = [];
  const options = { root: work, contexts: id => id === undefined ? [['main', {}]] : ({ storageDir: source, transport: 'folder' }),
    nativeRequest: async (method, params, id) => { requests.push(method); return method === 'beginSnapshot' ? { leaseId: 'lease-' + requests.length, storageDir: source } : method === 'releaseSnapshot' ? { released: true } : {}; },
    chooseRestore: async () => root, testDestination: { endpoint: 'http://127.0.0.1:15221', testOnly: true }, progressPollMs: 20, lateLeaseWaitMs: 2000, ...extra };
  const native = options.nativeRequest;
  options.nativeRequest = (method, ...args) => method === 'startPacking' ? Promise.resolve({ operationId: 'test-pack' })
    : method === 'operations' ? Promise.resolve([{ operationId: 'test-pack', state: 'completed' }]) : native(method, ...args);
  const service = createRegistrySyncService(options);
  await service.configure('main', { repository: 'test/vault', visibility: 'private', schedule: DEFAULT_REGISTRY_SCHEDULE });
  return { root, source, work, options, requests, service };
}
for (const mode of ['live', 'expired', 'foreign location', 'short range']) test('cancel and restart a partial upload: ' + mode, async t => {
  const expired = mode !== 'live';
  const chunk = 8 * 1024 ** 2, large = record(chunk + 49), small = record(21);
  const digest = data => 'sha256:' + createHash('sha256').update(data).digest('hex');
  const prefix = '/v2/test/vault/blobs/uploads/';
  const blobs = new Map(), lengths = [], starts = [], protectedData = new Map();
  let cancelled = false, manifest, queries = 0, part, counter = 0;
  const uploadProtection = {
    available: () => true,
    encrypt(text) { const id = String(++counter); protectedData.set(id, text); return Buffer.from(id); },
    decrypt(bytes) { return protectedData.get(bytes.toString()); },
  };
  async function fetcher(url, { method = 'GET', body, headers, signal }) {
    if (url.pathname.includes('/manifests/')) {
      if (method === 'PUT') { manifest = Buffer.from(body); return new Response(null, { status: 201 }); }
      return new Response(method === 'HEAD' ? null : manifest, { headers: { 'docker-content-digest': digest(manifest) } });
    }
    if (url.pathname.startsWith(prefix)) {
      if (method === 'POST') {
        starts.push(url.pathname);
        return new Response(null, { status: 202, headers: { Location: prefix + 'first' } });
      }
      if (method === 'GET') {
        queries++;
        assert.equal(url.searchParams.get('state'), 'synthetic-position');
        if (mode === 'expired') { part = null; return new Response(null, { status: 404 }); }
        return new Response(null, { status: 204, headers: {
          Location: mode === 'foreign location' ? 'https://example.invalid/upload' : prefix + 'refreshed',
          Range: mode === 'short range' ? '0-12' : '0-' + (chunk - 1) } });
      }
      if (method === 'PATCH') {
        lengths.push(body.length);
        part = Buffer.from(body);
        return new Response(null, { status: 202, headers: { Location: prefix + 'saved?state=synthetic-position', Range: '0-' + (chunk - 1) } });
      }
      assert.equal(method, 'PUT');
      const key = url.searchParams.get('digest');
      if (key === digest(large)) {
        if (!cancelled) {
          cancelled = true;
          await f.service.cancel('main', { backupOnly: true });
          signal.throwIfAborted();
        }
        assert.equal(url.pathname, prefix + (expired ? 'saved' : 'refreshed'));
        assert.equal(headers['Content-Range'], chunk + '-' + (large.length - 1));
        lengths.push(body.length);
        body = Buffer.concat([part, body]);
      }
      assert.equal(key, digest(body));
      assert.equal(blobs.has(key), false, 'no completed blob is sent twice');
      blobs.set(key, Buffer.from(body));
      return new Response(null, { status: 201 });
    }
    const key = url.pathname.split('/blobs/')[1];
    const bytes = blobs.get(key);
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(method === 'HEAD' ? null : bytes, { headers: { 'content-length': String(bytes.length), 'docker-content-digest': key } });
  }
  const f = await fixture(t, { uploadProtection, storageFactory: options => {
    const client = createRegistryStorage({ ...options, uploadConcurrency: 1, fetcher });
    return { ...client, list: async () => [] };
  } });
  await fs.mkdir(path.join(f.source, 'parts'));
  for (const [id, bytes] of [['1', small], ['2', large]]) await fs.writeFile(path.join(f.source, 'parts', id.repeat(32) + '.mfe'), bytes);
  await assert.rejects(f.service.sync('main'), { code: 'BACKUP_CANCELLED' });
  assert.ok(blobs.has(digest(small)));
  assert.equal(manifest, undefined);
  const stopped = await f.service.status('main');
  assert.equal(stopped.cancelledBackup, true);
  assert.ok(stopped.progress.completedBytes >= chunk);
  assert.equal(stopped.lastResult, null);
  assert.doesNotMatch(JSON.stringify(stopped), /synthetic-position|blobs\/uploads/);
  for (const file of await fs.readdir(f.work)) {
    if (file.endsWith('.bin') || file.endsWith('.json')) assert.doesNotMatch(await fs.readFile(path.join(f.work, file), 'utf8'), /synthetic-position/);
  }
  f.service.close();
  const filename = path.join(f.work, 'registry-sync.json');
  const state = JSON.parse(await fs.readFile(filename, 'utf8'));
  Object.values(state.rows)[0].cancelledBackup.progress.extra = 'untrusted';
  await fs.writeFile(filename, JSON.stringify(state));
  const restarted = createRegistrySyncService(f.options);
  const saved = await restarted.status('main');
  assert.equal(saved.state, 'cancelled');
  assert.deepEqual(saved.progress, stopped.progress);
  assert.equal((await restarted.sync('main')).verified, true);
  assert.equal(queries, 1);
  assert.deepEqual(lengths, expired ? [chunk, chunk, 85] : [chunk, 85]);
  assert.equal(starts.length, blobs.size + Number(expired));
  assert.equal((await restarted.status('main')).cancelledBackup, false);
  assert.equal((await fs.readdir(f.work)).some(file => file.endsWith('.bin')), false);
});

test('sealed cache parts stay pinned through upload, never copied into the plan, and release on success or failure', async t => {
  const name = 'parts/' + 'a'.repeat(32) + '.mfe', bytes = record(512);
  let released = 0, shouldFail = false;
  const f = await fixture(t, {
    nativeRequest: async (method, args) => {
      if (method === 'beginSnapshot') {
        assert.equal(args.leaseCacheParts, true);
        return { leaseId: 'pinned', storageDir: f.source, storageOnly: false, cacheRoot: f.root, cacheParts: [name] };
      }
      if (method === 'releaseSnapshot') { released++; return { released: true }; }
      return {};
    },
    storageFactory: () => ({ list: async () => [], publish: async ({ files, readFile }) => {
      assert.equal(released, shouldFail ? 1 : 0);
      const plans = path.join(f.work, 'snapshots');
      const plan = (await fs.readdir(plans)).find(name => name.startsWith('plan-'));
      assert.deepEqual(await fs.readdir(path.join(plans, plan)), ['vault.json']);
      // A later file must not change the current manifest or invalidate an existing part.
      await fs.writeFile(path.join(f.root, 'parts', 'b'.repeat(32) + '.mfe'), record());
      assert.deepEqual(files.map(file => file.path), [name, 'vault.json']);
      assert.deepEqual(await readFile(name), bytes);
      if (shouldFail) throw Object.assign(Error('private path'), { code: 'ENOSPC' });
      return { digest: 'sha256:' + 'b'.repeat(64), verified: true };
    } }),
  });
  await fs.mkdir(path.join(f.root, 'parts'));
  await fs.writeFile(path.join(f.root, name), bytes);
  assert.equal((await f.service.sync('main')).verified, true);
  assert.equal(released, 1);
  shouldFail = true;
  await assert.rejects(f.service.sync('main'), error => /local disk is full/.test(error.message) && !error.message.includes('private path'));
  assert.equal(released, 2);
  const temporary = path.join(f.work, 'snapshots');
  const remaining = await fs.readdir(temporary);
  assert.equal(remaining.length, 1);
  assert.match(remaining[0], /^preparation-[0-9a-f]{64}\.json$/);
  const hint = await fs.readFile(path.join(temporary, remaining[0]));
  assert.ok(hint.length < 2048 && !hint.includes(bytes));
  assert.deepEqual(await fs.readFile(path.join(f.root, name)), bytes);
});

// One revision from another device holding a commit object this drive does not have yet.
function remoteRevision() {
  const bytes = record(48, 0x61), digest = 'sha256:' + createHash('sha256').update(bytes).digest('hex');
  const file = { path: `commits/${'c'.repeat(32)}.mfe`, digest, size: bytes.length };
  const revision = { digest: 'sha256:' + 'e'.repeat(64), snapshot: { vaultId: 'a'.repeat(32), deviceId: 'f'.repeat(32), parents: [], fileCount: 1 }, tag: 'mfe-' + 'f'.repeat(32) + '-' + '1'.repeat(32), files: [file] };
  return { revision, list: async () => [revision],
    download: async (_digest, writeFile, signal) => { await writeFile(file.path, bytes, signal); return { digest: revision.digest, snapshot: { ...revision.snapshot, files: [{ ...file, mediaType: 'x' }] } }; } };
}
const until = async (fn, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return; await new Promise(r => setTimeout(r, 10)); } throw Error('condition not reached'); };

test('a full synchronization walks through named steps with counts, ending verified', async t => {
  const seen = [];
  let service;
  const watch = async () => { const s = await service.status('main'); const key = s.progress ? `${s.state}:${s.progress.step}` : s.state; if (seen.at(-1) !== key) seen.push(key); };
  const remote = remoteRevision();
  const f = await fixture(t, { storageFactory: () => ({
    list: async (...args) => { await watch(); return remote.list(...args); },
    download: async (...args) => { const value = await remote.download(...args); await watch(); return value; },
    publish: async ({ files, readFile, onVerifying, known }) => {
      for (const file of files) { if (known?.has(`sha256:${file.sha256}`)) continue; await readFile(file.path); await watch(); }
      onVerifying(); await watch();
      return { digest: 'sha256:' + 'b'.repeat(64), verified: true };
    } }),
  nativeRequest: async method => { if (service) await watch(); return method === 'beginSnapshot' ? { leaseId: 'l' + Math.random(), storageDir: f.source } : method === 'releaseSnapshot' ? { released: true } : {}; } });
  service = f.service;
  const result = await service.sync('main');
  assert.equal(result.verified, true);
  for (const expected of ['discovering:discovering', 'downloading:downloading', 'waiting-drive:waiting-drive', 'applying:applying', 'preparing:preparing', 'uploading:uploading', 'verifying:verifying'])
    assert.ok(seen.includes(expected), `${expected} was shown; saw ${seen.join(', ')}`);
  assert.equal((await service.status('main')).state, 'verified');
  assert.equal(result.downloaded, 1);
});

test('a drive with nothing new to download skips the download, the drive admission and the replay', async t => {
  const methods = [];
  const f = await fixture(t, { storageFactory: () => ({ list: async () => [], publish: async ({ files, readFile }) => { for (const file of files) await readFile(file.path); return { digest: 'sha256:' + 'b'.repeat(64), verified: true }; } }),
    nativeRequest: async (method, params) => { methods.push([method, params?.admissionOnly === true]); return method === 'beginSnapshot' ? { leaseId: 'only', storageDir: f.source, storageOnly: true } : method === 'releaseSnapshot' ? { released: true } : {}; } });
  await f.service.sync('main');
  assert.deepEqual(methods.filter(([method]) => method === 'beginSnapshot'), [['beginSnapshot', false]], 'only the snapshot lease was taken');
  assert.ok(!methods.some(([method]) => method === 'sync'), 'no native replay was started');
});

test('upload progress counts files and bytes against a known total', async t => {
  let snapshotProgress;
  const f = await fixture(t, { storageFactory: () => ({ list: async () => [],
    publish: async ({ files, readFile, onBytes, onUploaded }) => {
      for (const file of files) {
        const bytes = await readFile(file.path);
        assert.equal((await f.service.status('main')).progress.completedBytes, 0);
        onBytes(1);
        assert.equal((await f.service.status('main')).progress.completedBytes, 1);
        onBytes(bytes.length - 1);
        onUploaded(file);
      }
      snapshotProgress = (await f.service.status('main')).progress; return { digest: 'sha256:' + 'c'.repeat(64), verified: true }; } }) });
  await f.service.sync('main');
  assert.equal(snapshotProgress.step, 'uploading'); assert.equal(snapshotProgress.completedFiles, snapshotProgress.totalFiles);
  assert.ok(snapshotProgress.totalBytes > 0); assert.equal(snapshotProgress.completedBytes, snapshotProgress.totalBytes);
  assert.ok(Number.isFinite(snapshotProgress.stepStartedAt) && Number.isFinite(snapshotProgress.startedAt));
});

test('native staging counts are shown while the drive prepares its snapshot', async t => {
  let grant, counts = { preparing: true, partsDone: 0, partsTotal: 40, bytesDone: 0, bytesTotal: 4000 };
  const granted = new Promise(resolve => { grant = resolve; });
  const f = await fixture(t, { storageFactory: () => ({ list: async () => [] }),
    nativeRequest: async method => {
      if (method === 'snapshotProgress') return counts;
      if (method === 'beginSnapshot') { await granted; return { leaseId: 'staged', storageDir: f.source }; }
      return method === 'releaseSnapshot' ? { released: true } : {};
    } });
  const running = f.service.sync('main').catch(error => error);
  await until(async () => (await f.service.status('main')).progress?.totalFiles === 40);
  counts = { ...counts, partsDone: 10, bytesDone: 1000 };
  await until(async () => (await f.service.status('main')).progress?.completedFiles === 10);
  const progress = (await f.service.status('main')).progress;
  assert.equal(progress.unit, 'parts'); assert.equal(progress.completedBytes, 1000); assert.equal(progress.totalBytes, 4000);
  grant(); await running;
});

test('cancel while the drive is still staging ends the operation at once and releases a lease that arrives later', async t => {
  let grant; const granted = new Promise(resolve => { grant = resolve; });
  const released = [];
  const f = await fixture(t, { storageFactory: () => ({ list: async () => [] }),
    nativeRequest: async (method, params) => {
      if (method === 'beginSnapshot') { await granted; return { leaseId: 'late-lease', storageDir: f.source }; }
      if (method === 'releaseSnapshot') { released.push(params.leaseId); return { released: true }; }
      return {};
    } });
  const running = f.service.sync('main').then(() => null, error => error);
  await until(async () => (await f.service.status('main')).state === 'preparing');
  const started = Date.now();
  await f.service.cancel('main');
  setTimeout(grant, 300);
  const error = await running;
  assert.ok(error instanceof Error);
  assert.ok(Date.now() - started < 2500, 'cancel finished within seconds');
  assert.deepEqual(released, ['late-lease'], 'the lease granted after cancel was released');
  assert.equal(f.service.pending, false);
  assert.equal((await f.service.status('main')).state, 'cancelled');
});

test('a lease that never arrives after cancel keeps ownership explicit until it is released', async t => {
  let grant; const granted = new Promise(resolve => { grant = resolve; });
  const f = await fixture(t, { lateLeaseWaitMs: 100, storageFactory: () => ({ list: async () => [] }),
    nativeRequest: async method => {
      if (method === 'beginSnapshot') { await granted; return { leaseId: 'slow', storageDir: f.source }; }
      return method === 'releaseSnapshot' ? { released: true } : {};
    } });
  const running = f.service.sync('main').catch(() => {});
  await until(async () => (await f.service.status('main')).state === 'preparing');
  await f.service.cancel('main'); await running;
  assert.equal(f.service.pending, true); assert.equal((await f.service.status('main')).state, 'native-release-unverified');
  grant();
  await until(() => !f.service.pending);
  assert.equal((await f.service.status('main')).state, 'cancelled');
  await assert.rejects(f.service.sync('main'), /incomplete/, 'a new run can start once the late lease was released');
});

test('staging that stops reporting progress is stopped with a plain reason and nothing is uploaded', async t => {
  let uploads = 0;
  const f = await fixture(t, { nativeStallMs: 150, storageFactory: () => ({ list: async () => [], publish: async () => { uploads++; } }),
    nativeRequest: async (method, params) => {
      if (method === 'snapshotProgress') return { preparing: true, partsDone: 3, partsTotal: 9, bytesDone: 30, bytesTotal: 90 };
      if (method === 'beginSnapshot') return new Promise(() => {});
      return method === 'releaseSnapshot' ? { released: true } : {};
    }, lateLeaseWaitMs: 50 });
  await assert.rejects(f.service.sync('main'), /stopped making progress/);
  assert.equal(uploads, 0);
  assert.match((await f.service.status('main')).lastError, /stopped making progress/);
});

test('a drive that never confirms release times out with a plain reason and keeps the lease explicit', async t => {
  const f = await fixture(t, { releaseTimeoutMs: 100, storageFactory: () => ({ list: async () => [] }),
    nativeRequest: async method => method === 'beginSnapshot' ? { leaseId: 'held', storageDir: f.source } : method === 'releaseSnapshot' ? new Promise(() => {}) : {} });
  const started = Date.now();
  await assert.rejects(f.service.sync('main'));
  assert.ok(Date.now() - started < 3000);
  assert.equal((await f.service.status('main')).state, 'native-release-unverified');
});

test('cancel during the native replay stops waiting at once', async t => {
  const remote = remoteRevision();
  const f = await fixture(t, { storageFactory: () => ({ list: remote.list, download: remote.download }),
    nativeRequest: async method => {
      if (method === 'sync') return { sync: { running: true, pendingCommits: 4 } };
      if (method === 'statusSummary') return { sync: { running: true, pendingCommits: 3 } };
      return method === 'beginSnapshot' ? { leaseId: 'a', storageDir: f.source } : method === 'releaseSnapshot' ? { released: true } : {};
    } });
  const running = f.service.sync('main').catch(error => error);
  await until(async () => (await f.service.status('main')).progress?.pendingCommits === 3 || (await f.service.status('main')).progress?.pendingCommits === 4);
  assert.equal((await f.service.status('main')).state, 'applying');
  const started = Date.now(); await f.service.cancel('main'); await running;
  assert.ok(Date.now() - started < 2000);
  assert.equal((await f.service.status('main')).state, 'cancelled'); assert.equal(f.service.pending, false);
  assert.equal((await f.service.status('main')).lastError, null, 'a cancelled run leaves no error for the page to show');
});

test('a drive that stays busy is shown as waiting, then as staging once it starts, instead of failing after a minute', async t => {
  let refusals = 0, preparing = false;
  const f = await fixture(t, { storageFactory: () => ({ list: async () => [] }),
    nativeRequest: async method => {
      if (method === 'snapshotProgress') return { preparing, partsDone: 0, partsTotal: preparing ? 4 : 0, bytesDone: 0, bytesTotal: preparing ? 400 : 0 };
      if (method === 'beginSnapshot') {
        if (refusals++ < 6) throw Error('Lock the vault and wait for synchronization to stop before preparing an image.');
        preparing = true; await new Promise(resolve => setTimeout(resolve, 200)); return { leaseId: 'late', storageDir: f.source, storageOnly: true };
      }
      return method === 'releaseSnapshot' ? { released: true } : {};
    } });
  const seen = new Set(); let done = false;
  const running = f.service.sync('main').catch(() => {}).finally(() => { done = true; });
  while (!done) { const s = await f.service.status('main'); if (s.progress) seen.add(`${s.state}/${s.progress.phase}`); await new Promise(r => setTimeout(r, 5)); }
  await running;
  assert.ok(seen.has('waiting-drive/drive-busy'), [...seen].join(', '));
  assert.ok(seen.has('preparing/staging'), [...seen].join(', '));
});

test('the progress view gives a fraction, elapsed time and a slow note after the threshold', () => {
  const now = 1_000_000;
  const view = progressView({ step: 'preparing', phase: 'staging', unit: 'parts', completedFiles: 25, totalFiles: 100, completedBytes: 250, totalBytes: 1000, stepStartedAt: now - 65000, startedAt: now - 125000 }, now);
  assert.equal(view.fraction, 0.25); assert.equal(view.elapsedMs, 65000); assert.equal(view.totalElapsedMs, 125000); assert.equal(view.slow, false);
  const slow = progressView({ step: 'waiting-drive', stepStartedAt: now - SLOW_AFTER_MS['waiting-drive'] }, now);
  assert.equal(slow.slow, true); assert.equal(slow.fraction, null);
  assert.equal(progressView({ step: 'unknown-step' }, now), null);
  assert.equal(progressView(null, now), null);
});

test('sizes, durations and stored times are formatted for people', () => {
  assert.equal(formatBytes(1871), '1.8 KB'); assert.equal(formatBytes(7.0 * 1024 ** 3), '7.0 GB'); assert.equal(formatBytes(512), '512 B');
  assert.equal(formatDuration(65000), '1:05'); assert.equal(formatDuration(3723000), '1:02:03'); assert.equal(formatDuration(-5), '0:00');
  assert.equal(formatDurationLong(1735000), '28 min 55 sec'); assert.equal(formatDurationLong(3723000), '1 hr 2 min 3 sec');
  assert.equal(formatDurationLong(45000), '45 sec'); assert.equal(formatDurationLong(3723000, 'zh-HK'), '1 小時 2 分鐘 3 秒');
  const epoch = 1794964530876;
  const text = formatTimestamp(epoch, 'en');
  assert.ok(text && !text.includes(String(epoch)) && /2026/.test(text), text);
  assert.match(formatTimestamp(epoch, 'zh-HK'), /2026/);
  assert.equal(formatTimestamp(null), null); assert.equal(formatTimestamp('not a time'), null);
  assert.ok(formatTimestamp('2026-11-17T10:00:00.000Z', 'en'));
});
