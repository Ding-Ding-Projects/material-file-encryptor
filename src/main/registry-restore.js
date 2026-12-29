import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import { verifyStagedVault, releaseStagedObject } from './vault-image-snapshot.js';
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
export async function restoreSnapshotToFolder({ client, digest, storageDir, workRoot, signal, onProgress = () => {}, now = Date.now, staging: existingStaging = null }) {
  await physical(storageDir);
  if ((await fs.readdir(storageDir)).length) throw Error('The restore folder must be empty.');
  let staging = existingStaging, ownsStaging = !staging;
  if (staging) {
    if (typeof staging !== 'string' || !path.isAbsolute(staging)) throw Error('Invalid restore staging folder.');
    await physical(staging);
    const stat = await fs.lstat(staging);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('Invalid restore staging folder.');
  } else {
    await fs.mkdir(workRoot, { recursive: true, mode: 0o700 });
    staging = await fs.mkdtemp(path.join(workRoot, 'incoming-'));
  }
  async function stagedMatches(file) {
    if (!/^(?:vault\.json|(?:parts|commits|activity)\/(?:[a-f0-9]{32}|[a-f0-9]{64})\.mfe)$/.test(file.path)) throw Error('Invalid encrypted object path.');
    const filename = path.join(staging, file.path);
    let stat;
    try { stat = await fs.lstat(filename); }
    catch (error) { if (error.code === 'ENOENT') return false; throw error; }
    if (stat.isSymbolicLink() || !stat.isFile() || stat.size !== file.size) return false;
    await physical(filename);
    const content = await fs.readFile(filename, { signal });
    if (`sha256:${hash(content)}` === file.digest) return true;
    await fs.rm(filename, { force: true });
    return false;
  }
  try {
    const progress = createRestoreProgress(onProgress, now);
    progress.report();
    const revision = await client.download(digest, async (name, content) => {
      signal?.throwIfAborted(); await createFile(staging, name, content);
      progress.stored(name, content.length);
    }, signal, {
      onRevision: (_revision, files) => progress.listed(files),
      onBytes: (file, length) => progress.received(file, length),
      skip: async file => {
        if (!await stagedMatches(file)) return false;
        progress.stored(file.path, file.size);
        return true;
      },
    });
    progress.phase('checking');
    const verified = await verifyStagedVault(staging, revision.snapshot, signal);
    // The restore handler owns its incoming folder and allows pausing only before writing.
    const disposable = ownsStaging || (path.isAbsolute(workRoot) && path.dirname(staging) === path.resolve(workRoot) &&
      /^incoming-[a-zA-Z0-9]{6}$/.test(path.basename(staging)));
    const ordered = [...revision.snapshot.files].sort((a, b) => Number(a.path === 'vault.json') - Number(b.path === 'vault.json'));
    progress.phase('writing');
    for (const entry of ordered) {
      signal?.throwIfAborted();
      const content = await fs.readFile(path.join(staging, entry.path));
      if (`sha256:${hash(content)}` !== entry.digest) throw Error(FAILED);
      await createFile(storageDir, entry.path, content);
      if (disposable) await releaseStagedObject(staging, verified.get(entry.path));
      progress.written(content.length);
    }
    return { vaultId: revision.snapshot.vaultId, driveName: revision.driveName ?? null, files: progress.state.completedFiles, bytes: progress.state.completedBytes };
  } finally {
    if (ownsStaging) await fs.rm(staging, { recursive: true, force: true });
  }
}

export const restoreFolderName = () => `restored-vault-${randomUUID().slice(0, 8)}`;
