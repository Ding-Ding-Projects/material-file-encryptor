import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { restoreSnapshotToFolder } from '../src/main/registry-restore.js';

function record() {
  const bytes = Buffer.alloc(68);
  bytes.write('MFE1');
  bytes.writeInt32LE(32, 4);
  return bytes;
}

async function fixture(t) {
  const workRoot = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'registry-restore-'));
  t.after(() => fs.rm(workRoot, { recursive: true, force: true }));
  const storageDir = path.join(workRoot, 'destination');
  await fs.mkdir(storageDir);
  const staging = await fs.mkdtemp(path.join(workRoot, 'incoming-'));
  const vaultId = 'a'.repeat(32);
  const config = Buffer.from(JSON.stringify({
    Format: 3, VaultId: vaultId, Kind: 'password', Iterations: 600000,
    Salt: Buffer.alloc(32).toString('base64'), WrappedKey: record().toString('base64'), KeyCheck: record().toString('base64')
  }));
  const part = `parts/${'b'.repeat(32)}.mfe`;
  const objects = new Map([['vault.json', config], [part, record()]]);
  const files = [...objects].map(([name, bytes]) => ({
    path: name, size: bytes.length, digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex')
  }));
  const client = {
    async download(_digest, write, _signal, options) {
      const revision = { snapshot: { vaultId, files } };
      options.onRevision(revision, files);
      for (const file of files) {
        if (!await options.skip(file)) await write(file.path, objects.get(file.path));
      }
      return revision;
    }
  };
  return { workRoot, storageDir, staging, client, files, objects, part };
}

test('restore checks in place and releases a consumed part before publishing configuration', async t => {
  const f = await fixture(t);
  const progress = [];
  await restoreSnapshotToFolder({ ...f, onProgress: state => {
    if (state.phase === 'writing') progress.push(state.writtenFiles);
  } });
  assert.deepEqual(progress, [0, 1, 2]);
  assert.deepEqual(await fs.readdir(f.workRoot), [path.basename(f.staging), 'destination'].sort());
  assert.deepEqual(await fs.readdir(path.join(f.staging, 'parts')), []);
  for (const [name, bytes] of f.objects) {
    assert.deepEqual(await fs.readFile(path.join(f.storageDir, name)), bytes);
  }
});

test('a paused restore retains downloaded objects and never publishes a partial vault', async t => {
  const f = await fixture(t);
  const controller = new AbortController();
  await assert.rejects(restoreSnapshotToFolder({ ...f, signal: controller.signal, onProgress: state => {
    if (state.phase === 'checking') controller.abort();
  } }), { name: 'AbortError' });
  assert.deepEqual(await fs.readdir(f.storageDir), []);
  for (const [name, bytes] of f.objects) {
    assert.deepEqual(await fs.readFile(path.join(f.staging, name)), bytes);
  }
  await restoreSnapshotToFolder(f);
});

test('caller-owned staging outside the restore workspace is retained', async t => {
  const f = await fixture(t);
  await restoreSnapshotToFolder({ ...f, workRoot: path.join(f.workRoot, 'work') });
  for (const [name, bytes] of f.objects) {
    assert.deepEqual(await fs.readFile(path.join(f.staging, name)), bytes);
  }
});

test('a mismatched digest in staging prevents all destination writes', async t => {
  const f = await fixture(t);
  f.files[0].digest = 'sha256:' + '0'.repeat(64);
  await assert.rejects(restoreSnapshotToFolder(f), /changed/);
  assert.deepEqual(await fs.readdir(f.storageDir), []);
});

test('unexpected staged objects prevent all destination writes', async t => {
  const f = await fixture(t);
  await fs.mkdir(path.join(f.staging, 'commits'));
  await fs.writeFile(path.join(f.staging, 'commits', `${'c'.repeat(32)}.mfe`), record());
  await assert.rejects(restoreSnapshotToFolder(f), /changed/);
  assert.deepEqual(await fs.readdir(f.storageDir), []);
});

test('a destination collision retains the existing file and the unconsumed staged object', async t => {
  const f = await fixture(t);
  const target = path.join(f.storageDir, f.part);
  const download = f.client.download;
  f.client.download = async (...args) => {
    const revision = await download(...args);
    await fs.mkdir(path.dirname(target));
    await fs.writeFile(target, 'existing');
    return revision;
  };
  await assert.rejects(restoreSnapshotToFolder(f), { code: 'EEXIST' });
  assert.equal(await fs.readFile(target, 'utf8'), 'existing');
  assert.deepEqual(await fs.readFile(path.join(f.staging, f.part)), record());
  await assert.rejects(fs.stat(path.join(f.storageDir, 'vault.json')), { code: 'ENOENT' });
});
