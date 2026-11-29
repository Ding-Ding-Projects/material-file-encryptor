import fs from 'node:fs/promises';
import path from 'node:path';
import { createRegistryStorage } from './registry-storage.js';
import { restoreSnapshotToFolder, restoreFolderName } from './registry-restore.js';
import { snapshotReaders } from './auto-backup/read-guard.js';

export const HUB_DRIVE_METHODS = new Set(['hubDriveFolders', 'hubDriveFoldersDiscard', 'hubCatalogStart', 'hubCatalogStatus', 'hubCatalogCancel', 'hubEnsureRepository', 'hubRestoreSnapshot', 'hubRestoreStatus', 'hubRestoreCancel', 'hubShowFolder']);
const REPOSITORY = /^[a-z0-9][a-z0-9_-]{1,38}\/[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*$/;
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const fail = (code, message) => { const error = Error(message); error.code = code; return error; };
const SAFE = new Set(['SIGN_IN_REQUIRED', 'REPOSITORY_CREATE_DENIED', 'REPOSITORY_PRIVATE', 'REPOSITORY_NOT_WRITABLE', 'PROVIDER_UNAVAILABLE', 'AUTHENTICATION_REQUIRED']);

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
    let allocation = null, storageDir = null, created = null;
    try {
      if (location === 'choose') {
        const parent = await chooseParent();
        if (!parent) { job.state = 'cancelled'; return; }
        allocation = await locations.allocate({ withStorage: false });
        storageDir = path.join(parent, restoreFolderName());
        await fs.mkdir(storageDir, { mode: 0o700 }); created = storageDir;
      } else { allocation = await locations.allocate(); storageDir = allocation.storageDir; }
      job.state = 'downloading'; job.storageDir = storageDir;
      // Pruning on this computer leaves the snapshot alone while it is being read.
      const releaseRead = snapshotReaders.hold(repository.id, job.digest);
      let outcome;
      try {
        outcome = await restoreSnapshotToFolder({ client, digest: job.digest, storageDir, workRoot, signal: job.controller.signal,
          onProgress: progress => Object.assign(job, progress) });
      } finally { releaseRead(); }
      if (outcome.vaultId !== drive.id) throw fail('MISMATCH', 'The restored snapshot does not belong to the drive you chose.');
      job.state = 'done'; known.set(allocation.driveId, storageDir);
      job.result ={ driveId: allocation.driveId, storageDir, cacheDir: allocation.cacheDir, vaultId: outcome.vaultId, driveName: outcome.driveName ?? drive.name ?? null, repository: repository.id, visibility: repository.visibility, ownerOnly: allocation.ownerOnly };
    } catch (error) {
      job.state = job.controller.signal.aborted ? 'cancelled' : 'failed';
      job.error = { code: SAFE.has(error?.code) || error?.code === 'NOT_FOUND' || error?.code === 'MISMATCH' ? error.code : 'RESTORE_FAILED' };
      // Everything created for this attempt is ours and was never opened as a drive, so it is removed.
      if (created) await fs.rm(created, { recursive: true, force: true }).catch(() => {});
      if (allocation) await fs.rm(allocation.directory, { recursive: true, force: true }).catch(() => {});
    }
  }

  return async function hubDriveRequest(method, params = {}) {
    if (method === 'hubShowFolder') {
      if (!/^[a-f0-9]{16}$/.test(String(params.driveId))) throw fail('INVALID_NAME', 'Invalid drive folder.');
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
    if (method === 'hubRestoreStatus') return restoreStatus();
    if (method === 'hubRestoreCancel') { restore?.controller.abort(); return restoreStatus(); }
    if (method === 'hubRestoreSnapshot') {
      if (restore && ['downloading', 'starting'].includes(restore.state)) throw fail('BUSY', 'A restore is already running.');
      if (!REPOSITORY.test(params.repository) || !DIGEST.test(params.digest) || !['automatic', 'choose'].includes(params.location)) throw fail('INVALID_NAME', 'Invalid restore request.');
      const previous = restore;
      const job = restore = { state: 'starting', digest: params.digest, controller: new AbortController(), completedFiles: 0, completedBytes: 0, result: null, error: null };
      let found;
      try { found = await locate(params.repository, params.digest); } catch (error) { restore = previous; throw error; }
      if (job.controller.signal.aborted) { job.state = 'cancelled'; return restoreStatus(); }
      job.done = runRestore(job, found, params.location);
      await job.done;
      return restoreStatus();
    }
    throw fail('UNSUPPORTED', 'Unsupported Docker Hub drive request.');
  };
}
