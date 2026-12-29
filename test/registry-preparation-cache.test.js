import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { planRegistrySnapshot } from '../src/main/registry-snapshot-plan.js';

const key = 'b'.repeat(64);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function record(fill, size = 128) {
  const bytes = Buffer.alloc(size, fill);
  bytes.write('MFE1');
  bytes.writeInt32LE(bytes.length - 36, 4);
  return bytes;
}

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'preparation-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const source = path.join(root, 'source'), workRoot = path.join(root, 'work');
  const cache = path.join(workRoot, 'preparation-' + key + '.json');
  const legacy = 'parts/' + '1'.repeat(32) + '.mfe';
  const addressed = 'parts/' + digest(record(2)) + '.mfe';
  const commit = 'commits/' + '3'.repeat(32) + '.mfe';
  await fs.mkdir(path.join(source, 'parts'), { recursive: true });
  await fs.mkdir(path.join(source, 'commits'));
  await fs.writeFile(path.join(source, 'vault.json'), JSON.stringify({
    Format: 3, VaultId: 'a'.repeat(32), Kind: 'password', Iterations: 600000,
    Salt: Buffer.alloc(32).toString('base64'), WrappedKey: record(0, 68).toString('base64'), KeyCheck: record(0, 68).toString('base64'),
  }));
  for (const [name, fill] of [[legacy, 1], [addressed, 2], [commit, 3]]) await fs.writeFile(path.join(source, name), record(fill));
  const plan = async (options = {}) => {
    const result = await planRegistrySnapshot({ stagedRoot: source, workRoot, preparationKey: key, ...options });
    t.after(() => result.dispose());
    return result;
  };
  return { source, workRoot, cache, legacy, addressed, commit, plan };
}

test('retry uses only in-place parts, with no source names, content or metadata in the cache', async t => {
  const f = await fixture(t);
  const first = await f.plan();
  assert.equal(first.preparationReused, 0);
  await first.dispose();
  const raw = await fs.readFile(f.cache, 'utf8');
  assert.equal(JSON.parse(raw).entries.length, 2);
  assert.doesNotMatch(raw, /source|parts|commits|vault|MFE1|\.mfe|\//);
  const second = await f.plan();
  assert.equal(second.preparationReused, 2);
  assert.deepEqual(second.manifest, first.manifest);
  assert.equal(second.reused.size, 0);
  assert.deepEqual(await second.read(f.legacy), record(1));
  assert.deepEqual(await second.read(f.addressed), record(2));
  await second.clearPreparation();
  assert.equal((await f.plan()).preparationReused, 0);
});

test('cancellation preserves completed parts across a fresh plan, with no staging leak', async t => {
  const f = await fixture(t);
  const controller = new AbortController();
  await assert.rejects(f.plan({ signal: controller.signal, onProgress: state => {
    if (state.completedFiles === 2) controller.abort();
  } }), { name: 'AbortError' });
  assert.deepEqual(await fs.readdir(f.workRoot), [path.basename(f.cache)]);
  assert.equal((await f.plan()).preparationReused, 1);
});

test('a replacement with equal size and restored mtime still loses its old hint', async t => {
  const f = await fixture(t);
  await (await f.plan()).dispose();
  const filename = path.join(f.source, f.legacy);
  const { atime, mtime } = await fs.stat(filename);
  await fs.writeFile(filename, record(4));
  await fs.utimes(filename, atime, mtime);
  const next = await f.plan();
  assert.equal(next.preparationReused, 1);
  assert.deepEqual(await next.read(f.legacy), record(4));
  await fs.writeFile(filename, Buffer.alloc(128));
  await assert.rejects(f.plan(), /encrypted record format/);
});

test('malformed and oversized caches, stale temporary writes and unrelated keys cannot seed a plan', async t => {
  const f = await fixture(t);
  await (await f.plan()).dispose();
  const saved = await fs.readFile(f.cache, 'utf8');
  const other = 'c'.repeat(64);
  await fs.writeFile(path.join(f.workRoot, 'preparation-' + other + '.json'), saved);
  assert.equal((await f.plan({ preparationKey: other })).preparationReused, 0);
  await assert.rejects(f.plan({ preparationKey: '../outside' }), /preparation key/);
  for (const invalid of ['{', 'x'.repeat(2 * 1024 * 1024 + 1), saved.replace(/"version":1/, '"version":99')]) {
    await fs.writeFile(f.cache, invalid);
    await fs.writeFile(f.cache + '.tmp', saved);
    assert.equal((await f.plan()).preparationReused, 0);
    assert.equal((await f.plan()).preparationReused, 2);
  }
  assert.equal((await f.plan({ preparationKey: undefined })).preparationReused, 0);
  assert.equal((await f.plan({ stagedIsTemporary: true })).preparationReused, 0);
});

test('a forged legacy hint cannot skip the upload check and is discarded after a mismatch', async t => {
  const f = await fixture(t);
  await (await f.plan()).dispose();
  const doc = JSON.parse(await fs.readFile(f.cache, 'utf8'));
  const forged = 'f'.repeat(64);
  doc.entries.find(([id]) => id.length === 32)[2] = forged;
  await fs.writeFile(f.cache, JSON.stringify(doc));
  const next = await f.plan();
  assert.equal(next.preparationReused, 2);
  await assert.rejects(next.read(f.legacy), /changed/);
  assert.equal((await f.plan()).preparationReused, 0);
  await fs.writeFile(f.cache, JSON.stringify(doc));
  const known = new Map([[f.commit, { size: record(3).length, digest: 'sha256:' + forged }]]);
  const guarded = await f.plan({ known });
  assert.equal(guarded.preparationReused, 1);
  assert.deepEqual(await guarded.read(f.legacy), record(1));
  assert.equal(guarded.reused.size, 1);
});

test('periodic checkpoints survive interruption before the planner finishes', async t => {
  const f = await fixture(t);
  for (let i = 0; i < 65; i++) {
    const name = i.toString(16).padStart(32, '0') + '.mfe';
    await fs.writeFile(path.join(f.source, 'parts', name), record(i));
  }
  const controller = new AbortController();
  let checkpoint;
  await assert.rejects(f.plan({ signal: controller.signal, onProgress: state => {
    if (state.completedFiles === 66) {
      checkpoint = fs.readFile(f.cache, 'utf8');
      controller.abort();
    }
  } }), { name: 'AbortError' });
  assert.equal(JSON.parse(await checkpoint).entries.length, 65);
  assert.equal((await f.plan()).preparationReused, 65);
});

test('concurrent layer checks discard forged hints without affecting another source', async t => {
  const f = await fixture(t);
  const other = 'c'.repeat(64);
  await Promise.all([f.plan(), f.plan({ preparationKey: other })]);
  const document = JSON.parse(await fs.readFile(f.cache, 'utf8'));
  document.entries.find(([id]) => id.length === 32)[2] = 'e'.repeat(64);
  await fs.writeFile(f.cache, JSON.stringify(document));
  const retry = await f.plan();
  const results = await Promise.allSettled([retry.read(f.legacy), retry.read(f.legacy), retry.read(f.addressed)]);
  assert.deepEqual(results.map(result => result.status), ['rejected', 'rejected', 'fulfilled']);
  assert.deepEqual(results[2].value, record(2));
  await assert.rejects(fs.stat(f.cache), { code: 'ENOENT' });
  assert.equal((await f.plan({ preparationKey: other })).preparationReused, 2);
});
