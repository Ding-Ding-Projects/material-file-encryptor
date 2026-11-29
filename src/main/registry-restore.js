import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import { createVaultImageSnapshot } from './vault-image-snapshot.js';
import { physical, createFile } from './registry-sync-service.js';

const FAILED = 'The snapshot could not be restored. Nothing was kept.';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
// The kinds of object a drive is made of, in the order the restore screen lists them.
export const RESTORE_KINDS = Object.freeze(['parts', 'commits', 'activity', 'description']);
const kindOf = name => name === 'vault.json' ? 'description' : name.slice(0, name.indexOf('/'));

/** The running figures of one restore. Every report carries the whole picture, so a late reader misses nothing. */
function createRestoreProgress(onProgress, now) {
  const state = { phase: 'reading', startedAt: now(), phaseStartedAt: now(), totalFiles: 0, totalBytes: 0, completedFiles: 0, completedBytes: 0,
    receivedBytes: 0, writtenFiles: 0, writtenBytes: 0, groups: [], current: null };
  const report = () => onProgress({ ...state, groups: state.groups.map(group => ({ ...group })), current: state.current && { ...state.current } });
  const group = name => state.groups.find(item => item.id === kindOf(name));
  return {
    state,
    report,
    phase(name) { state.phase = name; state.phaseStartedAt = now(); state.current = null; report(); },
    listed(files) {
      state.groups = RESTORE_KINDS.map(id => { const own = files.filter(file => kindOf(file.path) === id);
        return { id, files: own.length, bytes: own.reduce((sum, file) => sum + file.size, 0), doneFiles: 0, doneBytes: 0 }; }).filter(item => item.files);
      state.totalFiles = files.length; state.totalBytes = files.reduce((sum, file) => sum + file.size, 0);
      this.phase('downloading');
    },
    received(file, length) {
      if (state.current?.name !== file.path) state.current = { name: file.path, bytes: file.size, received: 0 };
      state.current.received += length; state.receivedBytes = state.completedBytes + state.current.received; report();
    },
    stored(name, length) {
      state.completedFiles++; state.completedBytes += length; state.receivedBytes = state.completedBytes; state.current = null;
      const own = group(name); if (own) { own.doneFiles++; own.doneBytes += length; }
      report();
    },
    written(length) { state.writtenFiles++; state.writtenBytes += length; report(); }
  };
}

/**
 * Downloads one verified snapshot and writes it into an empty storage folder. The snapshot is staged,
 * checked structurally and by content address, and only then copied, with vault.json last so an
 * interrupted copy never looks like a complete drive. The folder is the caller's to clean up on failure.
 */
export async function restoreSnapshotToFolder({ client, digest, storageDir, workRoot, signal, onProgress = () => {}, now = Date.now }) {
  await physical(storageDir);
  if ((await fs.readdir(storageDir)).length) throw Error('The restore folder must be empty.');
  await fs.mkdir(workRoot, { recursive: true, mode: 0o700 });
  const staging = await fs.mkdtemp(path.join(workRoot, 'incoming-'));
  try {
    const progress = createRestoreProgress(onProgress, now);
    progress.report();
    const revision = await client.download(digest, async (name, content) => {
      signal?.throwIfAborted(); await createFile(staging, name, content);
      progress.stored(name, content.length);
    }, signal, { onRevision: (_revision, files) => progress.listed(files), onBytes: (file, length) => progress.received(file, length) });
    progress.phase('checking');
    const verified = await createVaultImageSnapshot({ source: staging, workRoot: path.join(workRoot, 'validation'), signal });
    try { if (verified.manifest.vaultId !== revision.snapshot.vaultId) throw Error(FAILED); }
    finally { await fs.rm(verified.directory, { recursive: true }); }
    const ordered = [...revision.snapshot.files].sort((a, b) => Number(a.path === 'vault.json') - Number(b.path === 'vault.json'));
    progress.phase('writing');
    for (const entry of ordered) {
      signal?.throwIfAborted();
      const content = await fs.readFile(path.join(staging, entry.path));
      if (`sha256:${hash(content)}` !== entry.digest) throw Error(FAILED);
      await createFile(storageDir, entry.path, content);
      progress.written(content.length);
    }
    return { vaultId: revision.snapshot.vaultId, driveName: revision.driveName ?? null, files: progress.state.completedFiles, bytes: progress.state.completedBytes };
  } finally { await fs.rm(staging, { recursive: true, force: true }); }
}

export const restoreFolderName = () => `restored-vault-${randomUUID().slice(0, 8)}`;
