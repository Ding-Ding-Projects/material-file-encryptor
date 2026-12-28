import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRegistryStorage } from './registry-storage.js';
import { restoreSnapshotToFolder, restoreFolderName } from './registry-restore.js';
import { inspectVaultConfiguration } from './vault-image-snapshot.js';
import { snapshotReaders } from './auto-backup/read-guard.js';

export const HUB_DRIVE_METHODS = new Set(['hubDriveFolders', 'hubDriveFoldersDiscard', 'hubCatalogStart', 'hubCatalogStatus', 'hubCatalogCancel', 'hubEnsureRepository', 'hubRestoreSnapshot', 'hubRestoreStatus', 'hubRestorePause', 'hubRestoreCancel', 'hubShowFolder']);
const REPOSITORY = /^[a-z0-9][a-z0-9_-]{1,38}\/[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*$/;
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const DRIVE_ID = /^[a-f0-9]{16}$/;
const PAUSED_FILE = 'paused-restore.json';
const fail = (code, message) => { const error = Error(message); error.code = code; return error; };
const SAFE = new Set(['SIGN_IN_REQUIRED', 'REPOSITORY_CREATE_DENIED', 'REPOSITORY_PRIVATE', 'REPOSITORY_NOT_WRITABLE', 'PROVIDER_UNAVAILABLE', 'AUTHENTICATION_REQUIRED']);
const pauseAbort = () => { const error = Error('Restore paused.'); error.name = 'AbortError'; error.code = 'RESTORE_PAUSED'; return error; };
const cancelAbort = () => { const error = Error('Restore cancelled.'); error.name = 'AbortError'; error.code = 'CANCELLED'; return error; };

/**
 * Main-process requests for Docker Hub drives. No path or registry address is accepted from the
 * renderer: folders are allocated here, and a snapshot can only be restored when the catalogue
 * has itself found it in a repository the signed-in account can read.
 *   chooseParent()  the existing native folder chooser (already validated), or null when cancelled.
 */
export function createHubDriveRequests({ locations, catalog, docker, workRoot, chooseParent, openFolder = async () => {}, createStorage = createRegistryStorage }) {
  const known = new Map();
  let restore = null;
  // The running figures are passed on as the restore reports them; an idle answer carries none.
  const PROGRESS = ['phase', 'startedAt', 'phaseStartedAt', 'totalFiles', 'totalBytes', 'receivedBytes', 'writtenFiles', 'writtenBytes', 'groups', 'current', 'storageDir'];
  const restoreStatus = () => ({ state: restore?.state ?? 'idle', completedFiles: restore?.completedFiles ?? 0, completedBytes: restore?.completedBytes ?? 0, result: restore?.result ?? null, error: restore?.error ?? null,
    ...Object.fromEntries(PROGRESS.filter(key => restore?.[key] !== undefined).map(key => [key, restore[key]])) });
  const pausedPath = () => path.join(workRoot, PAUSED_FILE);

  async function clearPaused() {
    await fs.rm(pausedPath(), { force: true }).catch(() => {});
  }

  async function writePaused(job) {
    await fs.mkdir(workRoot, { recursive: true, mode: 0o700 });
    const record = {
      version: 1,
      repository: job.repositoryName,
      digest: job.digest,
      location: job.location,
      allocation: job.allocation,
      storageDir: job.storageDir,
      created: job.created,
      staging: job.staging,
      completedFiles: Number(job.completedFiles) || 0,
      completedBytes: Number(job.completedBytes) || 0,
    };
    const temporary = path.join(workRoot, 'paused-' + randomUUID() + '.tmp');
    const handle = await fs.open(temporary, 'wx', 0o600);
    try {
      try { await handle.writeFile(JSON.stringify(record)); await handle.sync(); }
      finally { await handle.close(); }
      await fs.rename(temporary, pausedPath());
    } finally {
      await fs.unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
    }
  }

  async function loadPaused() {
    let raw;
    try { raw = await fs.readFile(pausedPath(), 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    if (raw.length > 65536) return null;
    let value;
    try { value = JSON.parse(raw); } catch { return null; }
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1 ||
        !REPOSITORY.test(value.repository ?? '') || !DIGEST.test(value.digest ?? '') || !['automatic', 'choose'].includes(value.location)) return null;
    const allocation = value.allocation;
    if (!allocation || typeof allocation !== 'object' || Array.isArray(allocation) ||
        !DRIVE_ID.test(allocation.driveId ?? '') || typeof allocation.directory !== 'string' || typeof allocation.storageDir !== 'string' ||
        typeof allocation.cacheDir !== 'string' || typeof allocation.ownerOnly !== 'boolean' ||
        path.resolve(allocation.directory) !== allocation.directory || path.basename(allocation.directory) !== allocation.driveId ||
        allocation.storageDir !== path.join(allocation.directory, 'storage') || allocation.cacheDir !== path.join(allocation.directory, 'cache') ||
        !locations.owns(allocation.directory)) return null;
    if (typeof value.storageDir !== 'string' || !path.isAbsolute(value.storageDir)) return null;
    if (value.location === 'automatic' && (value.created !== null || path.resolve(value.storageDir) !== path.resolve(allocation.storageDir))) return null;
    if (value.location === 'choose' && (typeof value.created !== 'string' || path.resolve(value.created) !== path.resolve(value.storageDir))) return null;
    if (typeof value.staging !== 'string' || path.dirname(path.resolve(value.staging)) !== path.resolve(workRoot) || !path.basename(value.staging).startsWith('incoming-')) return null;
    if (!Number.isSafeInteger(value.completedFiles) || value.completedFiles < 0 || !Number.isFinite(value.completedBytes) || value.completedBytes < 0) return null;
    return value;
  }

  function hydratePaused(value) {
    return {
      state: 'paused', repositoryName: value.repository, digest: value.digest, location: value.location,
      controller: new AbortController(), completedFiles: value.completedFiles, completedBytes: value.completedBytes,
      allocation: value.allocation, storageDir: value.storageDir, created: value.created, staging: value.staging,
      result: null, error: null, finished: true, pauseRequested: false, cancelRequested: false, done: Promise.resolve(),
    };
  }

  async function cleanupJobArtifacts(job) {
    if (job.staging) await fs.rm(job.staging, { recursive: true, force: true }).catch(() => {});
    if (job.created) await fs.rm(job.created, { recursive: true, force: true }).catch(() => {});
    if (job.allocation) await fs.rm(job.allocation.directory, { recursive: true, force: true }).catch(() => {});
    await clearPaused();
  }

  function findRevision(repositoryName, digest) {
    const repository = catalog.snapshot().repositories.find(item => item.id === repositoryName);
    const drive = repository?.drives.find(item => item.revisions.some(revision => revision.digest === digest));
    if (!repository || !drive) throw fail('NOT_FOUND', 'That snapshot was not found in the scanned repositories. Refresh the list and choose it again.');
    return { repository, drive };
  }

  /**
   * The list on screen can be older than the catalogue: a scan starts over after every backup here, and a snapshot made
   * on another computer arrives after the last scan. A snapshot the current scan lacks is looked for once more.
   */
  async function locate(repositoryName, digest) {
    try { return findRevision(repositoryName, digest); } catch (error) { if (typeof catalog.settled !== 'function') throw error; }
    if (catalog.pending) { await catalog.settled(); try { return findRevision(repositoryName, digest); } catch { /* the finished scan was older too */ } }
    catalog.start({ force: true }); await catalog.settled();
    return findRevision(repositoryName, digest);
  }

  async function runRestore(job, { repository, drive }, location) {
    const client = createStorage({ destination: { repository: repository.id, visibility: repository.visibility }, authorize: (name, signal) => docker.registryPullAuthorization(name, signal) });
    let copyComplete = false, reusable = false;
    job.controller = new AbortController();
    job.pauseRequested = false;
    job.cancelRequested = false;
    job.finished = false;
    job.error = null;
    job.result = null;
    try {
      if (!job.allocation) {
        if (location === 'choose') {
          const parent = await chooseParent();
          if (!parent) { job.state = 'cancelled'; job.finished = true; return; }
          job.allocation = await locations.allocate({ withStorage: false });
          job.storageDir = path.join(parent, restoreFolderName());
          await fs.mkdir(job.storageDir, { mode: 0o700 });
          job.created = job.storageDir;
        } else {
          job.allocation = await locations.allocate();
          job.storageDir = job.allocation.storageDir;
          job.created = null;
        }
      }
      if (!job.staging) {
        await fs.mkdir(workRoot, { recursive: true, mode: 0o700 });
        job.staging = await fs.mkdtemp(path.join(workRoot, 'incoming-'));
      }
      job.state = 'downloading';
      // Pruning on this computer leaves the snapshot alone while it is being read.
      const releaseRead = snapshotReaders.hold(repository.id, job.digest);
      let outcome;
      try {
        outcome = await restoreSnapshotToFolder({ client, digest: job.digest, storageDir: job.storageDir, workRoot, staging: job.staging,
          signal: job.controller.signal, onProgress: progress => Object.assign(job, progress) });
      } finally { releaseRead(); }
      if (outcome.vaultId !== drive.id) throw fail('MISMATCH', 'The restored snapshot does not belong to the drive you chose.');
      copyComplete = true;
      await fs.rm(job.staging, { recursive: true, force: true }).catch(() => {});
      job.staging = null;
      await clearPaused();
      if (location === 'automatic') {
        try {
          await locations.markRestored(job.allocation, { repository: repository.id, digest: job.digest, vaultId: outcome.vaultId,
            driveName: outcome.driveName ?? drive.name ?? null, visibility: repository.visibility });
          reusable = true;
        } catch { /* The verified copy remains usable even if its small local reuse receipt cannot be saved. */ }
      }
      job.state = 'done'; known.set(job.allocation.driveId, job.storageDir);
      job.result = { driveId: job.allocation.driveId, storageDir: job.storageDir, cacheDir: job.allocation.cacheDir, vaultId: outcome.vaultId,
        driveName: outcome.driveName ?? drive.name ?? null, repository: repository.id, visibility: repository.visibility,
        ownerOnly: job.allocation.ownerOnly, reused: false, reusable: location === 'automatic' ? reusable : null };
    } catch (error) {
      if (job.pauseRequested && !job.cancelRequested) {
        job.state = 'paused'; job.finished = true; job.current = null;
        await writePaused(job);
        return;
      }
      job.state = job.cancelRequested || job.controller.signal.aborted ? 'cancelled' : 'failed';
      if (job.state === 'failed') job.error = { code: SAFE.has(error?.code) || error?.code === 'NOT_FOUND' || error?.code === 'MISMATCH' ? error.code : 'RESTORE_FAILED' };
      job.current = null;
      // A complete local copy is retained if later receipt or response work fails.
      if (!copyComplete) {
        await cleanupJobArtifacts(job);
        job.staging = null; job.created = null; job.storageDir = null; job.allocation = null;
      }
    }
    job.finished = true;
  }

  async function reuseCompletedRestore(job, repositoryName, digest) {
    if (typeof locations.findRestoredSnapshots !== 'function') return false;
    const candidates = await locations.findRestoredSnapshots(repositoryName, digest);
    for (const candidate of candidates) {
      job.controller.signal.throwIfAborted();
      try {
        const filename = path.join(candidate.allocation.storageDir, 'vault.json');
        const handle = await fs.open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
        let config;
        try {
          const stat = await handle.stat();
          if (!stat.isFile() || stat.nlink > 1 || stat.size > 16384) continue;
          config = inspectVaultConfiguration(await handle.readFile());
        } finally { await handle.close(); }
        if (config.vaultId !== candidate.receipt.vaultId) continue;
        const { allocation } = candidate, receipt = candidate.receipt;
        const folder = allocation.storageDir;
        known.set(allocation.driveId, folder);
        job.state = 'done';
        job.result = { driveId: allocation.driveId, storageDir: folder, cacheDir: allocation.cacheDir,
          vaultId: receipt.vaultId, driveName: receipt.driveName, repository: receipt.repository,
          visibility: receipt.visibility, ownerOnly: allocation.ownerOnly, reused: true, reusable: true };
        job.finished = true;
        return true;
      } catch { /* A stale or damaged local copy is preserved and never selected for reuse. */ }
    }
    return false;
  }

  const request = async function hubDriveRequest(method, params = {}) {
    if (method === 'hubShowFolder') {
      if (!DRIVE_ID.test(String(params.driveId))) throw fail('INVALID_NAME', 'Invalid drive folder.');
      const folder = known.get(params.driveId);
      if (!folder) throw fail('NOT_FOUND', 'That drive folder is not known to this session.');
      await openFolder(folder); return { shown: true };
    }
    if (method === 'hubDriveFolders') { const folders = await locations.allocate(); known.set(folders.driveId, folders.storageDir); return { driveId: folders.driveId, storageDir: folders.storageDir, cacheDir: folders.cacheDir, ownerOnly: folders.ownerOnly }; }
    if (method === 'hubDriveFoldersDiscard') return { discarded: await locations.discardEmpty(params.driveId) };
    if (method === 'hubCatalogStart') return catalog.start({ force: params.force === true });
    if (method === 'hubCatalogStatus') return catalog.snapshot();
    if (method === 'hubCatalogCancel') return catalog.cancel();
    if (method === 'hubEnsureRepository') {
      if (!REPOSITORY.test(params.repository)) throw fail('INVALID_NAME', 'Repository names use lowercase letters, digits, dashes, dots and underscores.');
      try { const created = await docker.ensurePublicRepository(params.repository); catalog.invalidate?.(); return created; }
      catch (error) { throw fail(SAFE.has(error?.code) ? error.code : 'PROVIDER_UNAVAILABLE', SAFE.has(error?.code) ? error.message : 'Docker Hub could not prepare the repository. Check the connection and try again.'); }
    }
    if (method === 'hubRestoreStatus') {
      if (!restore) {
        const stored = await loadPaused();
        if (stored) restore = hydratePaused(stored);
      }
      return restoreStatus();
    }
    if (method === 'hubRestorePause') {
      const job = restore;
      if (!job || job.state !== 'downloading' || job.phase === 'writing' || job.finished) return restoreStatus();
      if (!job.pauseRequested && !job.cancelRequested) {
        job.pauseRequested = true;
        job.controller.abort(pauseAbort());
      }
      await job.done?.catch(() => {});
      return restoreStatus();
    }
    if (method === 'hubRestoreCancel') {
      if (!restore) {
        const stored = await loadPaused();
        if (stored) restore = hydratePaused(stored);
      }
      const job = restore;
      if (!job) return restoreStatus();
      if (job.state === 'paused') {
        job.cancelRequested = true; job.pauseRequested = false;
        job.state = 'cancelled'; job.finished = true; job.result = null; job.error = null;
        await cleanupJobArtifacts(job);
        job.allocation = null; job.staging = null; job.storageDir = null; job.created = null;
        return restoreStatus();
      }
      if (!job.finished) {
        job.cancelRequested = true; job.pauseRequested = false;
        job.controller.abort(cancelAbort());
      }
      return restoreStatus();
    }
    if (method === 'hubRestoreSnapshot') {
      if (!REPOSITORY.test(params.repository) || !DIGEST.test(params.digest) || !['automatic', 'choose'].includes(params.location)) throw fail('INVALID_NAME', 'Invalid restore request.');
      if (restore && ['downloading', 'starting', 'checking-local'].includes(restore.state) && !restore.finished) throw fail('BUSY', 'A restore is already running.');
      let job = restore?.state === 'paused' ? restore : null;
      if (!job) {
        const stored = await loadPaused();
        if (stored) {
          if (stored.repository !== params.repository || stored.digest !== params.digest || stored.location !== params.location)
            throw fail('BUSY', 'A paused restore must be resumed or cancelled before starting another.');
          job = restore = hydratePaused(stored);
        }
      }
      if (job) {
        if (job.repositoryName !== params.repository || job.digest !== params.digest || job.location !== params.location)
          throw fail('BUSY', 'A paused restore must be resumed or cancelled before starting another.');
        const found = await locate(params.repository, params.digest);
        job.done = runRestore(job, found, params.location);
        await job.done;
        return restoreStatus();
      }
      const previous = restore;
      job = restore = { state: 'starting', repositoryName: params.repository, digest: params.digest, location: params.location,
        controller: new AbortController(), completedFiles: 0, completedBytes: 0, allocation: null, storageDir: null, created: null, staging: null,
        result: null, error: null, finished: false, pauseRequested: false, cancelRequested: false, done: null };
      if (params.location === 'automatic') {
        job.state = 'checking-local';
        try {
          if (await reuseCompletedRestore(job, params.repository, params.digest)) return restoreStatus();
        } catch (error) {
          if (job.controller.signal.aborted) { job.state = 'cancelled'; job.finished = true; return restoreStatus(); }
          // A local inspection failure does not prevent restoring a fresh, separate copy.
        }
      }
      let found;
      try { found = await locate(params.repository, params.digest); } catch (error) { restore = previous; throw error; }
      if (job.controller.signal.aborted) { job.state = 'cancelled'; job.finished = true; return restoreStatus(); }
      job.done = runRestore(job, found, params.location);
      await job.done;
      return restoreStatus();
    }
    throw fail('UNSUPPORTED', 'Unsupported Docker Hub drive request.');
  };
  Object.defineProperty(request, 'pending', { get: () => Boolean(restore && restore.finished !== true && ['starting', 'checking-local', 'downloading', 'cancelled', 'failed'].includes(restore.state)) });
  return request;
}
