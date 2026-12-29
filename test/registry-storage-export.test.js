import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { registryStorageReport, exportRegistryStorage } from '../src/main/registry-storage-export.js';
import { validateRequest } from '../src/main/validation.js';

const request = { sessionId: 'main', format: 'compose' };
const digest = 'sha256:' + 'a'.repeat(64);
const repository = 'example/snapshots';
const verifiedAt = '2026-01-02T03:04:05.000Z';
const status = {
  sessionId: 'main', configured: true, state: 'paused',
  configuration: { repository },
  progress: { step: 'uploading', phase: 'uploading', unit: 'files', completedFiles: 1, totalFiles: 9,
    completedBytes: 15, totalBytes: 100 },
  lastResult: { repository, digest, verified: true, verifiedAt, published: false },
};

function readReport(format, content) {
  const [header, instruction, ...lines] = content.trimEnd().split('\n');
  assert.match(header, /^# Inspection only/);
  assert.equal(instruction, format === 'dockerfile' ? 'FROM scratch' : 'services: {}');
  if (format === 'dockerfile') {
    assert.ok(lines.every(line => line.startsWith('# ')));
    return JSON.parse(lines.map(line => line.slice(2)).join('\n'));
  }
  assert.ok(lines[0].startsWith('x-registry-backup: '));
  return JSON.parse(lines.join('\n').slice('x-registry-backup: '.length));
}

test('both inspection formats keep the paused transfer separate from the previous verified result', () => {
  for (const format of ['dockerfile', 'compose']) {
    const report = readReport(format, registryStorageReport(format, status));
    assert.equal(report.state, 'paused');
    assert.deepEqual(report.progress, { ...status.progress, pendingCommits: null });
    assert.deepEqual(report.lastVerifiedSnapshot, { reference: repository + '@' + digest, verifiedAt });
    assert.ok(Number.isFinite(Date.parse(report.capturedAt)));
  }
});

test('unverified or mismatched results and unsafe or unknown metadata never enter either output', () => {
  const injection = 'private-value\nRUN bad\nservices: ${TEST}';
  for (const format of ['compose', 'dockerfile']) {
    for (const changes of [{ verified: false }, { verifiedAt: null }, { digest: digest + injection },
      { repository: 'other/repo' }, { repository: injection }, { verifiedAt: injection }]) {
      const output = registryStorageReport(format, { ...status, state: injection, source: injection,
        configuration: { repository: changes.repository === injection ? injection : repository },
        lastResult: { ...status.lastResult, ...changes, tag: injection },
        progress: { ...status.progress, phase: injection, unit: injection, totalBytes: Number.MAX_VALUE } });
      assert.doesNotMatch(output, /private-value|sha256:|RUN bad/);
      const report = readReport(format, output);
      assert.equal(report.state, 'unknown');
      assert.equal(report.lastVerifiedSnapshot, null);
      assert.equal(report.progress.phase, null);
      assert.equal(report.progress.unit, null);
      assert.equal(report.progress.totalBytes, null);
    }
    const initial = readReport(format, registryStorageReport(format, { state: 'idle' }));
    assert.equal(initial.progress, null);
    assert.equal(initial.lastVerifiedSnapshot, null);
  }
});

test('the request accepts only the selected session and supported format', () => {
  assert.deepEqual(validateRequest('exportRegistryStorage', request), request);
  for (const extra of [{ format: 'sh' }, { sessionId: '../other' }, { path: 'output' }, { progress: {} }])
    assert.throws(() => validateRequest('exportRegistryStorage', { ...request, ...extra }));
});

const overview = { sessionId: 'second', format: 'dockerfile', overview: true, deviceId: 'b'.repeat(32), repository };

test('overview requests require a complete drive identity and cannot supply export data', () => {
  assert.deepEqual(validateRequest('exportRegistryStorage', overview), overview);
  for (const extra of [{ overview: false }, { deviceId: null }, { repository: undefined }, { source: 'private' },
    { deviceId: 'other' }, { digest }, { path: 'output' }])
    assert.throws(() => validateRequest('exportRegistryStorage', { ...overview, ...extra }));
});

test('the overview exports the preparing drive independently of the selected drive', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'registry-report-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'Dockerfile');
  const current = { ...status, source: 'private-folder', sessionId: 'second', deviceId: overview.deviceId,
    state: 'preparing', activeOperation: { sessionId: 'second' },
    progress: { step: 'preparing', phase: 'staging', unit: 'parts', completedFiles: 5, totalFiles: 30 } };
  const services = {
    selectedId: 'main',
    status: async id => {
      assert.equal(id, 'second');
      return structuredClone(current);
    },
    choose: async () => {
      current.progress.completedFiles++;
      return { filePath };
    },
    destination: async filename => filename,
  };
  assert.deepEqual(await exportRegistryStorage(overview, services), { saved: true });
  const saved = await fs.readFile(filePath, 'utf8');
  assert.doesNotMatch(saved, /private-folder|bbbbbbbb|second/);
  const report = readReport('dockerfile', saved);
  assert.equal(report.state, 'preparing');
  assert.equal(report.progress.completedFiles, 6);
  assert.equal(report.lastVerifiedSnapshot.reference, repository + '@' + digest);
});

test('a changed overview drive or destination cannot be exported from a stale dialog', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'registry-report-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const current = { ...status, source: 'private-folder', sessionId: 'second', deviceId: overview.deviceId };
  const services = { selectedId: 'main', status: async () => current, destination: async filename => filename,
    choose: async () => assert.fail('A stale request must stop before the picker') };
  await assert.rejects(exportRegistryStorage({ ...overview, deviceId: 'c'.repeat(32) }, services));
  for (const changes of [{ source: 'changed' }, { deviceId: 'c'.repeat(32) }, { configured: false },
    { configuration: { repository: 'other/repo' } }, { configuration: { repository, visibility: 'private' } },
    { state: 'preparing', activeOperation: { sessionId: 'main' } }]) {
    let picked = false;
    services.status = async () => picked ? { ...current, ...changes } : current;
    services.choose = async () => {
      picked = true;
      return { filePath: path.join(directory, 'Dockerfile') };
    };
    await assert.rejects(exportRegistryStorage(overview, services));
    assert.equal(picked, true);
  }
  assert.deepEqual(await fs.readdir(directory), []);
});

test('the picker can cancel, the latest status wins, and existing files are preserved', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'registry-report-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'compose.yaml');
  let reads = 0;
  let current = status;
  const services = {
    selectedId: 'main',
    choose: async () => ({ canceled: true, filePath }),
    destination: async filename => filename,
    status: async id => {
      assert.equal(id, 'main');
      reads++;
      return current;
    },
  };
  assert.deepEqual(await exportRegistryStorage(request, services), { saved: false, canceled: true });
  await assert.rejects(exportRegistryStorage({ ...request, sessionId: 'other' }, services));
  assert.equal(reads, 0);
  services.choose = async options => {
    assert.equal(options.defaultPath, 'compose.yaml');
    current = { ...status, state: 'uploading', progress: { ...status.progress, completedFiles: 7 } };
    return { filePath };
  };
  assert.deepEqual(await exportRegistryStorage(request, services), { saved: true });
  const saved = await fs.readFile(filePath, 'utf8');
  assert.equal(readReport('compose', saved).progress.completedFiles, 7);
  await assert.rejects(exportRegistryStorage(request, services), /Choose a new file/);
  assert.equal(await fs.readFile(filePath, 'utf8'), saved);
  services.choose = async () => ({ filePath: path.join(directory, 'another') });
  services.status = async () => ({ ...status, sessionId: 'other' });
  await assert.rejects(exportRegistryStorage(request, services));
  assert.deepEqual(await fs.readdir(directory), ['compose.yaml']);
});
