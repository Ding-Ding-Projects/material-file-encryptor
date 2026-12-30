import { publishAppearance } from './drive-appearance/appearance-publish.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { constants } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { createRegistryStorage, registryDestination, createRevisionCache } from './registry-storage.js';
import { uploadResumeStore } from './registry-upload-resume.js';
import { verifyStagedVault, releaseStagedObject, inspectVaultConfiguration, describeStorageObject, openStorageObject, inspectStorageObject, checkContentAddress } from './vault-image-snapshot.js';
import { CHANGED, planRegistrySnapshot } from './registry-snapshot-plan.js';
import { METADATA_TOO_LARGE, TRANSFER_STALLED } from './registry-limits.js';
import { TAG_CAPACITY, CONTINUATION_ERROR, continueRepository, listChain, repositoryChain } from './registry-continuation.js';
import { validateRegistrySchedule, nextRegistryRun, registryOccurrence } from './registry-schedule.js';
import { pruneDriveSnapshots } from './auto-backup/prune.js';
import { DEFAULT_RETENTION, validateRetention } from './auto-backup/retention.js';
import { snapshotReaders } from './auto-backup/read-guard.js';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const identity = stat => `${stat.dev}:${stat.ino}`;
const ERROR = 'Registry synchronization is incomplete. Local encrypted data was retained. Review the destination and retry.';
// Each step a person can see while synchronization runs. Row state and progress.step use these names.
const PHASES = { discovering: 'checking the destination', packing: 'packing the drive into full-size parts', 'waiting-drive': 'waiting for the drive to be ready', downloading: 'downloading snapshots from other devices',
  applying: 'applying downloaded history to the drive', preparing: 'preparing the encrypted snapshot', uploading: 'uploading', verifying: 'verifying the upload', pruning: 'removing old snapshots', restoring: 'restoring' };
// Only these display values survive cancellation. Never forward arbitrary
// persisted fields, server URLs or a previous operation's transfer speed.
function stoppedBackup(at, value) {
  if (!Number.isSafeInteger(at) || at < 0) return undefined;
  if (!value || typeof value.step !== 'string' || !Object.hasOwn(PHASES, value.step)) return { at, progress: null };
  const progress = { step: value.step, unit: ['parts', 'commits', 'files'].includes(value.unit) ? value.unit : 'files' };
  for (const key of ['completedFiles', 'totalFiles', 'completedBytes', 'totalBytes', 'snapshotFiles', 'snapshotBytes'])
    progress[key] = Number.isSafeInteger(value[key]) && value[key] >= 0 ? value[key] : null;
  return { at, progress };
}
const STALLED = 'The drive stopped making progress while preparing the snapshot. Nothing was uploaded.';
const RELEASE_TIMEOUT = 'The drive did not confirm that it was released in time.';
const BUSY = 'The drive stayed busy with other work. Retry when it has finished.';
const NOT_BACKED_UP = 'Back up this drive once before removing old snapshots.';
const REMOVE_INVALID = "Only this drive's own snapshots from this computer can be removed. Refresh the list and try again.";
export const PAUSED = 'Backup paused while you used the drive; it will resume.';
export const PAUSED_BY_USER = 'Backup paused. Resume it when you are ready.';
const PACK_REFUSED = 'The drive could not pack its parts before the backup.';
const PACK_FAILED = 'Packing the parts before the backup failed. The original parts were kept.';
const PACK_UNFINISHED = 'Packing the parts before the backup did not finish.';
const SAFE_REASONS = new Set(['The destination contains a different vault.', 'Snapshot catalogue exceeds this client limit. Narrow the repository before retrying.', 'Snapshot catalogue exceeds the metadata limit.', 'Native synchronization did not settle.', 'Native synchronization needs attention.', STALLED, RELEASE_TIMEOUT, BUSY, NOT_BACKED_UP, REMOVE_INVALID,
  PACK_REFUSED, PACK_FAILED, PACK_UNFINISHED, CHANGED, METADATA_TOO_LARGE, TRANSFER_STALLED, CONTINUATION_ERROR,
  'Vault image size exceeds its limit.', 'Vault image file count exceeds its limit.']);
const summary = value => value ? { state: value.state, at: value.at, pruned: value.pruned, failed: value.failed, kept: value.kept } : null;
/** The part size every Docker Hub backup packs to before its snapshot is staged: 80 MiB. */
export const BACKUP_PART_SIZE_BYTES = 80 * 1024 * 1024;
const sleep = ms =>new Promise(resolve => setTimeout(resolve, ms).unref?.());
/** Rejects as soon as the signal aborts. The underlying native request keeps running and is settled by its owner. */
function abortable(promise, signal) {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason instanceof Error ? signal.reason : Error('Cancelled.'));
    if (signal.aborted) { onAbort(); return; }
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(value => { signal.removeEventListener('abort', onAbort); resolve(value); }, error => { signal.removeEventListener('abort', onAbort); reject(error); });
  });
}
function withTimeout(promise, ms, message) {
  let timer; const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(Error(message)), ms); timer.unref?.(); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}
export async function physical(root) {
  if (typeof root !== 'string' || !path.isAbsolute(root)) throw Error('Choose an absolute local storage folder.');
  for (let cursor = path.resolve(root); ; cursor = path.dirname(cursor)) {
    const stat = await fs.lstat(cursor);
    if (stat.isSymbolicLink() || path.resolve(await fs.realpath(cursor)).toLowerCase() !== cursor.toLowerCase()) throw Error('Linked storage folders are not supported.');
    if (path.dirname(cursor) === cursor) break;
  }
  return path.resolve(root);
}
export async function createFile(root, relative, bytes) {
  if (!/^(?:vault\.json|(?:parts|commits|activity)\/(?:[a-f0-9]{32}|[a-f0-9]{64})\.mfe)$/.test(relative)) throw Error('Invalid encrypted object path.');
  await physical(root);
  const filename = path.join(root, relative);
  await fs.mkdir(path.dirname(filename), { recursive: true, mode: 0o700 }); await physical(path.dirname(filename));
  const temporary = path.join(path.dirname(filename), `.registry-${randomUUID()}.tmp`);
  const handle = await fs.open(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW || 0), 0o600);
  try {
    try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
    // Linking an already complete owned temporary file gives atomic no-replace publication.
    await fs.link(temporary, filename);
  } finally { await fs.unlink(temporary); }
}

/** Main-process orchestration. No registry endpoint or filesystem path is accepted from a renderer. */
export function createRegistrySyncService({ root, contexts, nativeRequest, authorize, chooseRestore, backgroundRegistration = async () => {}, storageFactory = createRegistryStorage, testDestination = null, now = Date.now, leaseRetryMs = 15 * 60000, nativeStallMs = 10 * 60000, releaseTimeoutMs = 30000, yieldWaitMs = 30000, resumeDelayMs = 60000, lateLeaseWaitMs = 20000, progressPollMs = 500, onChanged = () => {}, appearance = null,
  // Pruning: a delete-scoped authorization, an optional tag removal fallback, older snapshot dates and the rules.
  createContinuation = null, uploadProtection = null, authorizeDelete = null, deleteTag = null, tagDates = null, retention = () => DEFAULT_RETENTION, readers = snapshotReaders, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }) {
  let rows = {}, loaded = false, loading = null, configuring = false, ticking = false, saving = Promise.resolve(), active = null;
  const file = path.join(root, 'registry-sync.json');
  const sessionsFor = (key, vaultId, row) => uploadResumeStore({ root, key, vaultId, deviceId: row.deviceId,
    target: registryDestination({ ...testDestination, repository: row.repository, visibility: row.visibility }), protection: uploadProtection });
  async function readState() {
    if (loaded) return;
    await fs.mkdir(root, { recursive: true, mode: 0o700 }); await physical(root);
    try {
      const stat = await fs.lstat(file); if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 1024 ** 2) throw Error(ERROR);
      const value = JSON.parse(await fs.readFile(file, 'utf8'));
      if (value.version !== 1 || !value.rows || typeof value.rows !== 'object' || Array.isArray(value.rows) || Object.keys(value.rows).length > 100) throw Error(ERROR);
      for (const [key, row] of Object.entries(value.rows)) {
        if (!row || typeof row !== 'object' || !/^[a-f0-9]{64}$/.test(key) || !/^[a-f0-9]{32}$/.test(row.deviceId)) throw Error(ERROR);
        // Destinations saved before visibility existed were private; only new destinations default to public.
        row.visibility = registryDestination({ repository: row.repository, visibility: row.visibility ?? 'private' }).visibility; validateRegistrySchedule(row.schedule);
        repositoryChain(row);
        if (row.cancelledBackup) row.cancelledBackup = stoppedBackup(row.cancelledBackup.at, row.cancelledBackup.progress);
        if (row.nextDue !== null && !Number.isFinite(row.nextDue) || row.retryOccurrence !== undefined && !Number.isFinite(row.retryOccurrence)) throw Error(ERROR);
        if (row.paused !== undefined && (!row.paused || typeof row.paused !== 'object' || Array.isArray(row.paused) || !Number.isFinite(row.paused.at))) throw Error(ERROR);
        // An interrupted run must be reviewed or cancelled; only a clean pause survives a restart.
        if (row.interrupted) { delete row.paused; delete row.resumeAt; }
        // A backup paused for the drive keeps its pause across a restart, so it still resumes.
        // A backup paused by the person stays paused until they resume it.
        row.state = row.interrupted ? 'incomplete' : Number.isFinite(row.resumeAt) || row.paused ? 'paused' : 'idle'; row.lastError = row.interrupted ? ERROR : row.lastError;
        row.progress = null;
      }
      rows = value.rows;
    } catch (error) { if (error.code !== 'ENOENT') throw Error(ERROR); }
    loaded = true;
  }
  function load() {
    if (!loading) loading = readState().catch(error => { loading = null; throw error; });
    return loading;
  }
  function context(id, requireSource = true) {
    const value = contexts(id);
    if (!value || requireSource && (!value.storageDir || value.transport !== 'folder')) throw Error('Select a folder-backed vault first.');
    const source = value.storageDir || '';
    return { ...value, storageDir: source, key: hash(Buffer.from(source ? path.resolve(source).toLowerCase() : `unbound:${id}`)) };
  }
  function save() {
    saving = saving.catch(() => {}).then(async () => {
      const temporary = path.join(root, `state-${randomUUID()}.tmp`);
      const handle = await fs.open(temporary, 'wx', 0o600);
      try {
        try { await handle.writeFile(JSON.stringify({ version: 1, rows })); await handle.sync(); } finally { await handle.close(); }
        await fs.rename(temporary, file);
        if (process.platform !== 'win32') { const directory = await fs.open(root, 'r'); try { await directory.sync(); } finally { await directory.close(); } }
      } finally { await fs.unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; }); }
    });
    return saving;
  }
  // One verified-snapshot cache for every client of this service, so repeated listings do not spend Docker Hub pulls.
  const revisionCache = createRevisionCache();
  function storage(row, authorizer = authorize) { return storageFactory({ destination: testDestination ? { ...testDestination, repository: row.repository, visibility: row.visibility } : { repository: row.repository, visibility: row.visibility }, authorize: authorizer, revisionCache }); }
  /**
   * Removes this drive's own old snapshots after a verified backup. It never fails the backup: a problem is
   * recorded on the row and the same snapshots are simply tried again after the next backup.
   */
  async function prune(row, revisions, vaultId, newest, signal) {
    if (typeof authorizeDelete !== 'function' && !testDestination) { row.lastPrune = { state: 'unavailable', at: new Date(now()).toISOString(), pruned: 0, failed: 0, kept: null }; return row.lastPrune; }
    step(row, 'pruning', { unit: 'snapshots', totalFiles: null });
    try {
      const policy = validateRetention(retention(row));
      let dates = null;
      if (typeof tagDates === 'function' && revisions.some(item => !Number.isFinite(item.createdAt))) { try { dates = await tagDates(row.repository, signal); } catch { dates = null; } }
      const client = storage(row, (name, authSignal) => authorizeDelete(name, authSignal, row.visibility));
      const outcome = await pruneDriveSnapshots({ client, revisions, deviceId: row.deviceId, vaultId, newest, policy, timeZone, signal, now,
        protect: readers.heldDigests(row.repository), isHeld: digest => readers.isHeld(row.repository, digest), tagDates: dates,
        deleteTag: typeof deleteTag === 'function' ? (tag, tagSignal) => deleteTag(row.repository, tag, tagSignal) : null });
      row.lastPrune = { state: outcome.state, at: outcome.at, pruned: outcome.pruned, failed: outcome.failed, kept: outcome.kept, keep: outcome.keep.slice(0, 200) };
      if (Number.isSafeInteger(row.tagCount)) row.tagCount = Math.max(0, row.tagCount - outcome.pruned);
      row.snapshotCount = Math.max(0, (row.snapshotCount ?? 0) - outcome.pruned);
    } catch (error) {
      row.lastPrune = { state: signal.aborted ? 'interrupted' : 'failed', at: new Date(now()).toISOString(), pruned: 0, failed: 0, kept: null };
      void error;
    }
    return row.lastPrune;
  }
  async function status(id) {
    await load(); const current = context(id, false), row = rows[current.key];
    // A person-paused backup stays the visible state until it is resumed or cancelled, even if a listing or restore ran meanwhile.
    const runningHere = Boolean(active) && active.key === current.key;
    const paused = runningHere ? active.pauseRequested === true : Boolean(row?.paused) && !row?.interrupted;
    const pausedAt = runningHere && active.pauseRequested ? row.paused?.at : row?.paused && !row?.interrupted ? row.paused.at : null;
    return structuredClone({ activeOperation: active ? { sessionId: active.id, state: rows[active.key]?.state || 'incomplete' } : null, sessionId: id, source: current.storageDir, configured: Boolean(row), configuration: row ? { repository: row.repository, visibility: row.visibility, schedule: row.schedule } : null,
      state: paused ? 'paused' : !runningHere && row?.cancelledBackup && row.state === 'idle' ? 'cancelled' : row?.state || 'unconfigured',
      progress: runningHere ? row?.progress || null : row?.paused?.progress || row?.progress || row?.cancelledBackup?.progress || null,
      cancelledBackup: !runningHere && Boolean(row?.cancelledBackup) && !row.interrupted && !row.paused && !row.lastError,
      cancelledAt: Number.isFinite(row?.cancelledBackup?.at) ? row.cancelledBackup.at : null,
      paused: pausedAt ? { at: pausedAt } : null, nextDue: row?.nextDue || null, lastResult: row?.lastResult || null, restoreRecovery: row?.restoreRecovery || null, lastError: paused ? null : row?.lastError || null,
      ...(row?.previousRepositories ? { previousRepositories: row.previousRepositories } : {}),
      lastPrune: row?.lastPrune || null, tagCount: Number.isSafeInteger(row?.tagCount) ? row.tagCount : null, snapshotCount: Number.isSafeInteger(row?.snapshotCount) ? row.snapshotCount : null, deviceId: row?.deviceId || null });
  }
  async function exclusive(id, action, requireSource = true, kind = 'other') {
    await load(); const current = context(id, requireSource), row = rows[current.key]; if (!row) throw Error('Save a registry destination first.');
    if (active || configuring) throw Error('Wait for the current registry operation.');
    const controller = new AbortController(); active = { id, kind, controller, key: current.key, leases: new Set(), late: new Set(), settled: false, failure: null, yielded: false, pauseRequested: false, pausePromise: null, resumePause: null, completion: null, timer: null, arm: null };
    const operation = active;
    // A large transfer can run for hours. Expire inactivity, never a progressing or user-paused transfer.
    operation.arm = () => {
      if (operation.pauseRequested || controller.signal.aborted || active !== operation || operation.settled) return;
      if (operation.timer) { operation.timer.refresh(); return; }
      operation.timer = setTimeout(() => { operation.failure = TRANSFER_STALLED; controller.abort(); }, 3600000);
      operation.timer.unref();
    };
    operation.arm();
    const cancelNative = () => { void nativeRequest('cancelSnapshot', {}, id).catch(() => {}); };
    controller.signal.addEventListener('abort', cancelNative, { once: true });
    row.lastError = null; row.interrupted = true; row.progress = null; row.operationStartedAt = now();
    // A new synchronization explicitly resumes; listing snapshots or restoring never discards a pause.
    if (kind === 'sync') { delete row.resumeAt; delete row.paused; delete row.cancelledBackup; }
    try { await save(); const completion = action(current, row, controller.signal); operation.completion = completion; return await completion; }
    catch (error) {
      if (operation.pauseRequested) { row.state = 'paused'; row.paused = { at: now(), progress: row.progress ? structuredClone(row.progress) : null }; row.lastError = null; throw Error(PAUSED_BY_USER); }
      // Using the drive pauses a backup at a safe point instead of being refused; it resumes on its own.
      if (operation.yielded) { row.state = 'paused'; row.resumeAt = now() + resumeDelayMs; throw Error(PAUSED); }
      const failedStep = PHASES[row.state];
      // A stall or a timeout aborts the work like Cancel does, but it is reported as a failure with its plain reason.
      const cancelled = controller.signal.aborted && !operation.failure;
      if (cancelled && kind === 'sync') row.cancelledBackup = stoppedBackup(now(), row.progress);
      const message = operation.failure || error?.message;
      row.state = cancelled ? 'cancelled' : 'incomplete';
      // Plain reasons written by this service are shown; anything else keeps the generic message.
      const status = Number.isInteger(error?.httpStatus) ? error.httpStatus : null;
      const reason = cancelled ? '' : SAFE_REASONS.has(message) || error?.nativeReason === true ? ' ' + message
        : status ? ` Docker Hub answered HTTP ${status}.`
        : error?.code === 'ENOSPC' ? ' The local disk is full.'
        : error?.name === 'TimeoutError' ? ' A registry request timed out.' : '';
      // The step name says where it stopped without exposing paths, account details or registry responses.
      const where = !cancelled && failedStep ? ` (stopped while ${failedStep})` : '';
      // A cancelled run is not a failure, so it leaves no error behind for the page to show in red.
      row.lastError = cancelled ? null : ERROR + reason + where;
      if (cancelled && kind === 'sync') throw Object.assign(Error(ERROR), { code: 'BACKUP_CANCELLED' });
      throw Error(ERROR + reason + where);
    }
    finally {
      clearTimeout(operation.timer); controller.signal.removeEventListener('abort', cancelNative);
      // A lease that the drive grants after Cancel is released as soon as it arrives. Wait a little for it.
      await settleLate(operation, lateLeaseWaitMs);
      row.interrupted = operation.leases.size > 0 || operation.late.size > 0; row.progress = null;
      operation.settled = true;
      // The reason the work stopped stays visible beside the release warning.
      if (row.interrupted) { row.state = 'native-release-unverified'; row.lastError = (row.lastError ? row.lastError + ' ' : '') + 'Native snapshot release is unverified. Retry Cancel before closing or starting another operation.'; }
      else active = null;
      await save();
    }
  }
  /** A person pause waits at a safe boundary with the prepared plan and native snapshot still owned, so Resume continues them. */
  async function holdForPause(operation) {
    if (!operation.pauseRequested) return;
    const row = rows[operation.key];
    row.state = 'paused';
    row.paused ??= { at: now(), progress: row.progress ? structuredClone(row.progress) : null };
    await save();
    await operation.pausePromise;
  }
  async function settleLate(operation, ms) {
    if (!operation.late.size) return;
    await Promise.race([Promise.allSettled([...operation.late]), sleep(ms)]);
  }
  /** Describes the visible step. Counts stay null when the step has nothing to count. */
  function step(row, name, counts = {}) {
    active?.arm();
    row.state = name;
    row.progress = { step: name, phase: counts.phase || name, startedAt: row.operationStartedAt ?? now(), stepStartedAt: now(), unit: 'files',
      completedFiles: 0, totalFiles: null, completedBytes: 0, totalBytes: null, ...counts };
  }
  /**
   * The drive's icon and banner travel as their own small public artifact beside its backups. A failure here never
   * fails the backup; it is recorded so the page can say the images were not updated.
   */
  async function shareAppearance(row, client, vaultId, signal) {
    if (row.tagCount >= TAG_CAPACITY) return;
    if (typeof appearance !== 'function') return;
    try { const result = await publishAppearance({ storage: client, vaultId, appearance: await appearance(vaultId), signal }); row.appearanceError = null; row.appearancePublished = result.published ? new Date(now()).toISOString() : row.appearancePublished ?? null; }
    catch (error) { if (signal.aborted) throw error; row.appearanceError = 'The drive icon and banner could not be published. The backup itself finished.'; }
  }
  /**
   * Packs the drive's files into parts of its configured size before a snapshot is staged. Writes land as one small
   * part per write call and packing normally runs later, so without this a backup uploads thousands of tiny layers
   * (a 2.8 GB file became 5,752 objects instead of about 36 at 80 MiB). Already packed files are skipped, so this is
   * cheap when there is nothing to do. A host without these requests skips straight to staging.
   */
  async function packBeforeSnapshot(id, row, signal) {
    // Backups always use 80 MiB parts. A drive could report a 1 MiB target, and a file counts as packed
    // only when its part size equals the target, so packing to the drive's own value left 1 MiB parts in place.
    // Packing the whole drive also makes 80 MiB the drive's part size for later writes.
    const cap = BACKUP_PART_SIZE_BYTES;
    // Packing rewrites parts, which needs the unlocked drive. A backup taken on lock uploads the parts as they are.
    let summary = null;
    try { summary = await abortable(nativeRequest('statusSummary', {}, id), signal); } catch (error) { if (signal.aborted) throw error; }
    if (summary?.locked === true) return { packed: false, reason: 'locked' };
    // Resume and scheduled syncs must not start another whole-drive packing operation when the native side already
    // reports the target size with an empty queue. New writes still arrive here with pending work and are packed.
    let diagnostics = null;
    try { diagnostics = await abortable(nativeRequest('storageDiagnostics', {}, id), signal); } catch (error) { if (signal.aborted) throw error; }
    if (diagnostics?.targetPartSizeBytes === cap && diagnostics?.pendingPackingFiles === 0 && diagnostics?.packingRunning !== true)
      return { packed: true, partSizeBytes: cap, reason: 'already-packed' };
    step(row, 'packing', { unit: 'bytes', partSizeBytes: cap });
    let started;
    try { started = await abortable(nativeRequest('startPacking', { partSizeBytes: cap, automatic: true }, id), signal); }
    catch (error) { if (signal.aborted) throw error; throw Error(PACK_REFUSED); }
    const operationId = started?.operationId;
    if (typeof operationId !== 'string' || !operationId) throw Error(PACK_REFUSED);
    let deadline = now() + 6 * 3600000, lastPacked = '';
    try {
      for (;;) {
        signal.throwIfAborted();
        const list = await abortable(nativeRequest('operations', {}, id), signal);
        const operation = Array.isArray(list) ? list.find(item => item?.operationId === operationId) : null;
        const paused = operation?.state === 'paused' || operation?.state === 'pausing';
        const packed = operation && [operation.phase, operation.completedFiles, operation.bytesCompleted].join(':');
        if (paused || (packed && packed !== lastPacked)) {
          active?.arm(); lastPacked = packed;
          deadline = now() + 6 * 3600000;
        }
        if (operation) Object.assign(row.progress, { phase: paused ? 'packing-paused' : operation.phase === 'publication' ? 'packing-publication' : 'packing',
          completedBytes: Number(operation.bytesCompleted) || 0, totalBytes: Number(operation.totalBytes) || null,
          completedFiles: Number(operation.completedFiles) || 0, totalFiles: Number(operation.totalFiles) || null });
         if (!operation) throw Error(PACK_UNFINISHED);
         if (operation.state === 'completed') return { packed: true, partSizeBytes: cap };
        if (operation.state === 'failed') throw Error(PACK_FAILED);
        // Cancelling packing only stops the rewrite. The original parts are intact, so the backup
        // carries on with them as they are, exactly like a backup taken on lock.
        if (operation.state === 'cancelled') return { packed: false, reason: 'cancelled' };
        // A paused pack waits for Resume or Cancel; time spent paused never counts against the deadline.
        if (now() >= deadline) throw Error(PACK_UNFINISHED);
        await abortable(sleep(500), signal);
      }
    } catch (error) {
      if (signal.aborted) void nativeRequest('cancelOperation', { operationId }, id).catch(() => {});
      throw error;
    }
  }
  // Native staging reports parts and bytes; a host without that request simply leaves the counts empty.
  async function watchStaging(operation, id, row, purpose = 'admission') {
    let lastKey = '', changedAt = now(), stopped = false;
    const poll = (async () => {
      while (!stopped && !operation.controller.signal.aborted) {
        await sleep(progressPollMs); if (stopped) break;
        let value = null; try { value = await withTimeout(nativeRequest('snapshotProgress', {}, id), 10000, 'progress'); } catch { /* Older host or a busy reply. */ }
        if (stopped) break;
        // A drive that was busy has now started staging: the visible step follows it.
        if (value?.preparing && purpose === 'snapshot' && row.state === 'waiting-drive') step(row, 'preparing', { phase: 'staging' });
        if (value && row.progress && Number.isSafeInteger(value.partsTotal) && value.partsTotal > 0) {
          row.progress.unit = 'parts'; row.progress.completedFiles = value.partsDone; row.progress.totalFiles = value.partsTotal;
          row.progress.completedBytes = value.bytesDone; row.progress.totalBytes = value.bytesTotal;
        }
        const key = value ? `${value.partsDone}:${value.bytesDone}:${value.partsTotal}` : 'none';
        if (key !== lastKey) { lastKey = key; changedAt = now(); operation.arm(); }
        // Only a host that reports counts can be judged stalled; staging that is merely slow keeps moving them.
        else if (value?.preparing && now() - changedAt >= nativeStallMs) { operation.failure = STALLED; operation.controller.abort(); break; }
      }
    })();
    poll.catch(() => {});
    // The loop checks the flag after every wait, so it never writes progress for a later step.
    return () => { stopped = true; };
  }
  async function acquire(id, source, purpose = 'admission', extra = {}) {
    const operation = active, signal = operation.controller.signal, row = rows[operation.key];
    signal.throwIfAborted();
    step(row, purpose === 'snapshot' ? 'preparing' : 'waiting-drive', { phase: purpose === 'snapshot' ? 'staging' : 'waiting-drive' });
    let lease;
    const stopWatching = await watchStaging(operation, id, row, purpose);
    try {
      // Native refusals here are plain sentences meant for people, so they may be shown; anything path-like stays hidden.
      // Any in-flight native request (even a status refresh from an open page) makes the host refuse the lease
      // for a moment, so a busy refusal is retried briefly instead of failing the whole backup.
      const deadline = Date.now() + leaseRetryMs;
      for (;;) {
        const request = nativeRequest('beginSnapshot', { storageDir: source, ...(purpose === 'admission' ? { admissionOnly: true } : {}), ...extra }, id);
        try { lease = await abortable(request, signal); break; }
        catch (error) {
          if (signal.aborted) {
            // The drive may still grant this lease after Cancel; it is released the moment it arrives.
            const late = request.then(value => adoptLate(operation, id, value), () => {}).finally(() => { operation.late.delete(late); finishLate(operation); });
            operation.late.add(late);
            throw error;
          }
          const busy = /wait for synchronization to stop|still releasing native work/i.test(String(error?.message || ''));
          // A drive still writing a large change answers "busy" for a while. Waiting is shown as its own step,
          // bounded, and cancellable; giving up after a minute made large drives fail for no reason.
          if (busy && Date.now() >= deadline) { lease = Error(BUSY); break; }
          if (!busy) { lease = error; break; }
          if (row.state !== 'waiting-drive' || row.progress?.phase !== 'drive-busy') step(row, 'waiting-drive', { phase: 'drive-busy' });
          await abortable(sleep(250), signal);
        }
      }
    } finally { await stopWatching(); }
    if (lease instanceof Error) try { throw lease; }
    catch (error) { const shown = Error(String(error?.message || '')); const m = shown.message; if (m && m.length <= 200 && !m.includes('/') && !m.includes('\\') && !/[A-Za-z]:/.test(m)) shown.nativeReason = true; throw shown; }
    if (typeof lease?.leaseId !== 'string' || !lease.leaseId || typeof lease.storageDir !== 'string') throw Error('Invalid native snapshot lease.');
    operation.leases.add(lease.leaseId);
    // Cancel during the hand-over still releases the lease before the operation settles.
    if (signal.aborted) { await release(id, lease, operation); signal.throwIfAborted(); }
    return lease;
  }
  async function adoptLate(operation, id, lease) {
    if (typeof lease?.leaseId !== 'string' || !lease.leaseId) return;
    operation.leases.add(lease.leaseId);
    await release(id, lease, operation).catch(() => {});
  }
  function finishLate(operation) {
    // A late lease that has been released lets a settled operation end without another Cancel.
    if (!operation.settled || operation.leases.size || operation.late.size || active !== operation) return;
    const row = rows[operation.key]; row.state = 'cancelled'; row.interrupted = false; row.lastError = null; active = null; void save().catch(() => {});
  }
  async function release(id, lease, operation = active) {
    const result = await withTimeout(nativeRequest('releaseSnapshot', { leaseId: lease.leaseId }, id), releaseTimeoutMs, RELEASE_TIMEOUT);
    if (result?.released !== true) throw Error('Native snapshot release was not confirmed.');
    operation.leases.delete(lease.leaseId);
  }
  /** True when this drive already holds the registry object: same path and size, and the same bytes unless the name is its own hash. */
  async function presentLocally(source, file) {
    const filename = path.join(source, file.path);
    let stat; try { stat = await fs.lstat(filename); } catch (error) { if (error.code === 'ENOENT') return false; throw error; }
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== file.size) return false;
    // A part named by its own content hash is identical whenever the name and size match.
    if (/^parts\/[a-f0-9]{64}\.mfe$/.test(file.path)) return file.digest === `sha256:${file.path.slice(6, 70)}`;
    await physical(filename);
    return `sha256:${hash(await fs.readFile(filename))}` === file.digest;
  }
  /** Downloads one revision (or only the listed objects of it) into this service's staging and checks every object. */
  async function stageRevision(client, digest, signal, row, only = null) {
    const progress = active.arm;
    const staging = await fs.mkdtemp(path.join(root, 'incoming-'));
    try {
      const revision = await client.download(digest, async (name, bytes) => {
        signal.throwIfAborted(); await createFile(staging, name, bytes); progress();
        if (row?.progress) { row.progress.completedFiles++; row.progress.completedBytes += bytes.length; }
      }, signal, { only, onBytes: progress });
      const files = only ? revision.snapshot.files.filter(file => only.has(file.path)) : revision.snapshot.files;
      let verified;
      if (!only) {
        // Structural and content-address verification precedes activation. Normal unlock authenticates the vault key.
        verified = await verifyStagedVault(staging, revision.snapshot, signal, progress);
      } else {
        verified = new Map();
        // A partial download is checked object by object: structure, content address and, for vault.json, the vault identity.
        for (const file of files) {
          signal.throwIfAborted();
          if (file.path === 'vault.json') {
            if (inspectVaultConfiguration(await fs.readFile(path.join(staging, 'vault.json'))).vaultId !== revision.snapshot.vaultId) throw Error(ERROR);
            continue;
          }
          const described = await describeStorageObject(staging, file.path), handle = await openStorageObject(staging, described);
          verified.set(file.path, described);
          progress();
          try { await inspectStorageObject(handle, file.path, described.bytes, signal); } finally { await handle.close(); }
          checkContentAddress(file.path, file.digest.slice(7));
        }
      }
      return { staging, revision, files, verified };
    } catch (error) { await fs.rm(staging, { recursive: true, force: true }); throw error; }
  }
  async function mergeObjects({ staging, files, verified }, source, signal, row = null) {
    await physical(source);
    // Objects are append-only. A differing object is a collision, never an overwrite.
    // Transaction metadata is copied last so incomplete transfers remain undiscoverable by replay.
    const ordered = [...files].sort((a, b) => Number(a.path.startsWith('commits/')) - Number(b.path.startsWith('commits/')));
    for (const entry of ordered) {
      signal.throwIfAborted(); const incoming = await fs.readFile(path.join(staging, entry.path));
      if (`sha256:${hash(incoming)}` !== entry.digest) throw Error(ERROR);
      try { await createFile(source, entry.path, incoming); }
      catch (error) {
        if (error.code !== 'EEXIST') throw error;
        const existing = path.join(source, entry.path); await physical(existing);
        const stat = await fs.lstat(existing); if (!stat.isFile() || stat.nlink !== 1 || stat.size !== incoming.length || hash(await fs.readFile(existing)) !== hash(incoming)) throw Error('Immutable encrypted object collision.');
      }
      if (verified.has(entry.path)) await releaseStagedObject(staging, verified.get(entry.path));
      active.arm();
      if (row?.progress) { row.progress.completedFiles++; row.progress.completedBytes += incoming.length; }
    }
  }
  // The installed task is shared by per-drive schedules and the automatic backup switch.
  let automaticBackground = false;
  let registrationError = null;
  async function registerBackground(automatic) {
    const needed = automatic || Object.values(rows).some(row => row.schedule.enabled && row.schedule.background);
    try {
      await backgroundRegistration(needed);
      registrationError = null;
    } catch {
      registrationError = 'Background task registration is incomplete. Manual synchronization remains available.';
      throw Error(registrationError);
    }
  }
  const service = {
    status,
    get background() { return { active: automaticBackground && !registrationError, error: registrationError }; },
    async setAutoBackground(enabled) {
      await load();
      if (active || configuring || ticking) throw Error('Wait for registry synchronization.');
      configuring = true;
      try {
        await registerBackground(enabled);
        automaticBackground = enabled;
      } catch (error) {
        // A failed readback may still have created a task. Restore the previous shared demand.
        try { await registerBackground(automaticBackground); }
        catch { throw Error('Background task registration and rollback are incomplete. Check the installed task.'); }
        throw error;
      } finally { configuring = false; }
    },
    async initialize({ automatic = false } = {}) {
      await load();
      if (active || configuring) throw Error('Wait for registry synchronization.');
      configuring = true;
      try {
        automaticBackground = automatic;
        try { await registerBackground(automaticBackground); }
        catch {
          for (const row of Object.values(rows)) if (row.schedule.enabled && row.schedule.background) row.lastError = 'Background task registration is incomplete. Manual synchronization remains available.';
          await save();
        }
      } finally { configuring = false; }
    },
    async configure(id, configuration) {
      await load(); if (active || configuring || ticking) throw Error('Wait for registry synchronization.');
      const current = context(id, false);
      // A request that omits visibility keeps an existing destination's choice and otherwise defaults to public.
      const destination = registryDestination({ repository: configuration.repository, visibility: configuration.visibility ?? rows[current.key]?.visibility });
      const schedule = validateRegistrySchedule(configuration.schedule);
      if (schedule.enabled && (!current.storageDir || current.transport !== 'folder')) throw Error('Restore or select a folder-backed vault before enabling its schedule.');
      if (!rows[current.key] && Object.keys(rows).length >= 100) throw Error('The registry destination limit has been reached.');
      configuring = true;
      try {
        const previous = rows[current.key];
        const sameDestination = previous?.repository === configuration.repository && previous?.visibility === destination.visibility;
        const keptPause = sameDestination && previous?.paused ? previous.paused : null;
        rows[current.key] = { deviceId: previous?.deviceId || randomUUID().replaceAll('-', ''), repository: configuration.repository, visibility: destination.visibility, schedule,
          ...(sameDestination && previous.previousRepositories ? { previousRepositories: previous.previousRepositories } : {}),
          ...(sameDestination && previous.uploadPending ? { uploadPending: true } : {}),
          ...(sameDestination && previous.cancelledBackup ? { cancelledBackup: previous.cancelledBackup } : {}),
          state: keptPause ? 'paused' : 'idle', ...(keptPause ? { paused: keptPause } : {}), nextDue: nextRegistryRun(schedule, now()), lastResult: sameDestination ? previous.lastResult : null, restoreRecovery: previous?.restoreRecovery || null, lastError: null };
        await save();
        // Registration failure leaves configuration saved but explicitly incomplete. It must never fail the saved
        // destination itself: a restored drive would then look as if its correct password had been rejected.
        try { await registerBackground(automaticBackground); }
        catch { rows[current.key].lastError = 'Background task registration is incomplete. Manual synchronization remains available.'; await save(); }
        return await status(id);
      } finally { configuring = false; }
    },
    sync(id) {
      return exclusive(id, async (current, row, signal) => {
        const operation = active;
        let client = storage(row); step(row, 'discovering', { totalFiles: null }); let downloaded = 0;
        const ownVaultId = JSON.parse(await fs.readFile(path.join(current.storageDir, 'vault.json'), 'utf8')).VaultId;
        // Other drives may share this repository; only this drive's snapshots take part in its synchronization.
        let revisions = await client.list(signal, { vaultId: ownVaultId, includeFiles: true });
        const full = (revisions.tagCount ?? revisions.length) >= TAG_CAPACITY;
        // Every object any of this drive's snapshots holds is already on the registry and never uploaded again.
        const known = new Map();
        for (const item of revisions) for (const file of item.files || []) known.set(file.path, { size: file.size, digest: file.digest });
        // Revisions already merged here, and objects this drive already has, cost nothing to download again.
        const merged = new Set(Array.isArray(row.merged) ? row.merged : []);
        const wanted = [];
        for (const item of revisions) {
          if (item.snapshot.vaultId !== ownVaultId) throw Error('The destination contains a different vault.');
          if (merged.has(item.digest)) continue;
          if (!Array.isArray(item.files)) { wanted.push({ item, missing: null }); continue; }
          const missing = [];
          for (const file of item.files) { signal.throwIfAborted(); if (!await presentLocally(current.storageDir, file)) missing.push(file); operation.arm(); }
          if (missing.length) wanted.push({ item, missing }); else merged.add(item.digest);
        }
        row.merged = [...merged].slice(-500);
        if (wanted.length) {
          step(row, 'downloading', { totalFiles: wanted.reduce((n, entry) => n + (entry.missing ? entry.missing.length : entry.item.snapshot.fileCount), 0),
            totalBytes: wanted.every(entry => entry.missing) ? wanted.reduce((n, entry) => n + entry.missing.reduce((m, file) => m + file.size, 0), 0) : null });
          // Downloads land in this service's own staging first; the drive is only held while verified objects are written.
          const staged = [];
          try {
            for (const entry of wanted) staged.push(await stageRevision(client, entry.item.digest, signal, row, entry.missing ? new Set(entry.missing.map(file => file.path)) : null));
            const admission = await acquire(id, current.storageDir, 'admission');
            try {
              signal.throwIfAborted();
              step(row, 'downloading', { phase: 'merging', totalFiles: staged.reduce((n, entry) => n + entry.files.length, 0) });
              for (const entry of staged) { await mergeObjects(entry, current.storageDir, signal, row); downloaded++; merged.add(entry.revision.digest); }
            } finally { await release(id, admission); }
          } finally { for (const entry of staged) await fs.rm(entry.staging, { recursive: true, force: true }); }
          row.merged = [...merged].slice(-500);
          // The existing native replay owns concurrent file conflict preservation and live handles.
          signal.throwIfAborted();
          step(row, 'applying', { unit: 'commits', completedFiles: null });
          let native = await abortable(nativeRequest('sync', {}, id), signal);
          const nativeDeadline = now() + 30 * 60000;
          while (native?.sync?.running) {
            signal.throwIfAborted(); if (now() >= nativeDeadline) throw Error('Native synchronization did not settle.');
            // Pending work counts stand in for a bar: they show the replay is moving even without a total.
            if (Number.isSafeInteger(native.sync.pendingCommits)) row.progress.pendingCommits = native.sync.pendingCommits;
            await abortable(sleep(200), signal);
            native = await abortable(nativeRequest('statusSummary', {}, id), signal);
          }
          if (native?.locked !== true && native?.sync?.error) throw Error('Native synchronization needs attention.');
          row.replayDeferred = native?.locked === true;
        } else row.replayDeferred = false;
        const replayDeferred = row.replayDeferred === true;
        await holdForPause(operation);
        // Pack first, so the snapshot holds parts of the drive's chosen size rather than one per write.
        if (!replayDeferred) await packBeforeSnapshot(id, row, signal);
        await holdForPause(operation);
        let lease, plan, pinnedLease;
        try {
          try {
            // The native host pins sealed, cache-only parts for this upload. Older hosts stage them instead.
            lease = await acquire(id, current.storageDir, 'snapshot', { leaveSourceParts: true, leaseCacheParts: true });
            signal.throwIfAborted();
            step(row, 'preparing', { phase: 'checking', unit: 'files' });
            plan = await planRegistrySnapshot({ stagedRoot: lease.storageDir, stagedIsTemporary: lease.storageOnly !== true,
              sourceRoot: typeof lease.sourceRoot === 'string' ? lease.sourceRoot : null, sourceParts: Array.isArray(lease.sourceParts) ? lease.sourceParts : [],
              cacheRoot: typeof lease.cacheRoot === 'string' ? lease.cacheRoot : null, cacheParts: lease.cacheParts ?? [],
              known: full ? new Map() : known, preparationKey: current.key, workRoot: path.join(root, 'snapshots'), signal,
              onProgress: ({ phase, completedFiles, totalFiles, completedBytes, totalBytes }) => {
                operation.arm();
                if (row.state !== 'preparing') return;
                Object.assign(row.progress, { phase, completedFiles, totalFiles, completedBytes, totalBytes });
              } });
            if (lease.cacheParts?.length) pinnedLease = lease;
          } finally { if (lease && !pinnedLease) await release(id, lease); }
          if (plan.manifest.vaultId !== ownVaultId) throw Error('The destination contains a different vault.');
          const fingerprint = hash(Buffer.from(JSON.stringify(plan.manifest.files)));
          row.tagCount = Number.isSafeInteger(revisions.tagCount) ? revisions.tagCount : null; row.snapshotCount = revisions.length;
          if (!plan.preparationReused && row.lastResult?.fingerprint === fingerprint && revisions.some(item => item.digest === row.lastResult.digest)) {
            const unchanged = { ...row.lastResult, downloaded, replayDeferred, published: false, verifiedAt: new Date(now()).toISOString() };
            await prune(row, revisions, ownVaultId, unchanged.digest, signal);
            await shareAppearance(row, client, ownVaultId, signal);
            delete row.uploadPending;
            await (await sessionsFor(current.key, ownVaultId, row)).clear();
            await plan.clearPreparation?.();
            row.state = 'verified'; return row.lastResult = { ...unchanged, prune: summary(row.lastPrune) };
          }
          // A changed snapshot in a full repository starts a self-contained continuation.
          // Never carry old layer availability or parent manifests across repositories.
          while ((revisions.tagCount ?? revisions.length) >= TAG_CAPACITY) {
            await holdForPause(operation);
            const { created } = await continueRepository({ row, rows, create: createContinuation, save, signal });
            client = storage(row);
            revisions = await client.list(signal, { vaultId: ownVaultId, includeFiles: true });
            row.tagCount = revisions.tagCount ?? revisions.length;
            row.snapshotCount = revisions.length;
            if (created && row.tagCount >= TAG_CAPACITY) throw Error(CONTINUATION_ERROR);
          }
          let uploadedFiles = plan.upload.length, uploadedBytes = plan.uploadBytes;
          step(row, 'uploading', { phase: 'preparing-upload', totalFiles: uploadedFiles, totalBytes: uploadedBytes, snapshotFiles: plan.manifest.files.length, snapshotBytes: plan.totalBytes });
          await holdForPause(operation);
          const retry = row.uploadPending === true;
          const sessions = await sessionsFor(current.key, ownVaultId, row);
          row.uploadPending = true;
          signal.throwIfAborted();
          const result = await client.publish({ vaultId: plan.manifest.vaultId, deviceId: row.deviceId, driveName: current.driveName, retry, sessions,
            parents: [...new Set(revisions.map(item => item.digest))], files: plan.manifest.files,
            known: new Set(plan.manifest.files.filter(file => plan.reused.has(file.path)).map(file => `sha256:${file.sha256}`)),
            onVerifying: () => step(row, 'verifying', { totalFiles: null }),
            onBytes: count => { row.progress.completedBytes += count; operation.arm(); },
            onUploaded: () => { row.progress.completedFiles++; operation.arm(); },
            onSkipped: file => {
              operation.arm();
              if (!plan.reused.has(file.path)) {
                uploadedFiles--;
                uploadedBytes -= file.bytes;
                if (retry) {
                  row.progress.completedFiles++;
                  row.progress.completedBytes += file.bytes;
                } else {
                  row.progress.totalFiles = uploadedFiles;
                  row.progress.totalBytes = uploadedBytes;
                }
              }
            },
            readFile: async name => { await holdForPause(operation); return plan.read(name, signal); } }, signal)
            .catch(async error => { await sessions.save(); throw error; });
          const published = { ...result, fingerprint, downloaded, replayDeferred, published: true, uploadedFiles, uploadedBytes, verifiedAt: new Date(now()).toISOString() };
          if (result.verified === true) {
            delete row.uploadPending;
            await sessions.clear();
            await plan.clearPreparation?.();
          }
          // The verified snapshot is recorded before pruning, so an interrupted prune never loses it.
          row.lastResult = published; row.snapshotCount++; if (Number.isSafeInteger(row.tagCount)) row.tagCount++;
          if (typeof result?.tag === 'string' && typeof result?.digest === 'string')
            await prune(row, [...revisions, { digest: result.digest, tag: result.tag, snapshot: { vaultId: ownVaultId }, createdAt: Date.parse(result.createdAt ?? '') }], ownVaultId, result.digest, signal);
          await shareAppearance(row, client, ownVaultId, signal);
          row.state = 'verified'; return row.lastResult = { ...published, prune: summary(row.lastPrune) };
        } finally {
          try { if (pinnedLease) await release(id, pinnedLease, operation); }
          finally { if (plan) await plan.dispose(); }
        }
      }, true, 'sync');
    },
    /** Called before the drive itself is locked, unlocked, mounted or changed. A running backup pauses rather than holding the drive. */
    async yieldForDrive() {
      const operation = active;
      if (!operation || !['sync', 'prune'].includes(operation.kind)) return { yielded: false };
      operation.yielded = true; operation.controller.abort();
      // A person-paused operation may be waiting at its safe boundary. Wake it so this abort still releases the drive.
      operation.resumePause?.(); operation.pausePromise = null; operation.resumePause = null;
      const end = Date.now() + yieldWaitMs;
      while (active === operation && Date.now() < end) await sleep(50);
      if (active === operation) throw Error('The backup is still releasing the drive. Retry in a moment.');
      return { yielded: true };
    },
    /** Applies the retention rules now, without a new backup. The last verified snapshot must still be listed. */
    pruneNow(id) {
      return exclusive(id, async (current, row, signal) => {
        step(row, 'discovering', { totalFiles: null });
        const ownVaultId = JSON.parse(await fs.readFile(path.join(current.storageDir, 'vault.json'), 'utf8')).VaultId;
        const revisions = await storage(row).list(signal, { vaultId: ownVaultId });
        row.tagCount = Number.isSafeInteger(revisions.tagCount) ? revisions.tagCount : null; row.snapshotCount = revisions.length;
        const newest = row.lastResult?.digest;
        if (typeof newest !== 'string' || !revisions.some(item => item.digest === newest)) { row.state = 'idle'; throw Error(NOT_BACKED_UP); }
        const outcome = await prune(row, revisions, ownVaultId, newest, signal);
        row.state = 'idle'; return summary(outcome);
      }, true, 'prune');
    },
    /** This computer's own snapshots of the drive, newest first, for a removal the person confirms tag by tag. */
    listOwnSnapshots(id) {
      return exclusive(id, async (current, row, signal) => {
        step(row, 'discovering', { totalFiles: null });
        const ownVaultId = JSON.parse(await fs.readFile(path.join(current.storageDir, 'vault.json'), 'utf8')).VaultId;
        const own = (await storage(row).list(signal, { vaultId: ownVaultId })).filter(item => item.tag.slice(4, 36) === row.deviceId);
        row.state = 'idle';
        return { repository: row.repository, snapshots: own.map(item => ({ tag: item.tag, digest: item.digest, createdAt: Number.isFinite(item.createdAt) ? new Date(item.createdAt).toISOString() : null })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) };
      }, true, 'remove');
    },
    /**
     * Removes exactly the confirmed tags, each of which must still be one of this computer's snapshots of this drive.
     * Snapshots of other drives and other computers can never be named here. Each removal is verified by a 404.
     */
    removeOwnSnapshots(id, tags) {
      return exclusive(id, async (current, row, signal) => {
        if (!Array.isArray(tags) || !tags.length || tags.length > 1000 || new Set(tags).size !== tags.length) throw Error(REMOVE_INVALID);
        if (typeof authorizeDelete !== 'function' && !testDestination) throw Error(REMOVE_INVALID);
        step(row, 'pruning', { unit: 'snapshots', totalFiles: tags.length });
        const ownVaultId = JSON.parse(await fs.readFile(path.join(current.storageDir, 'vault.json'), 'utf8')).VaultId;
        const own = new Map((await storage(row).list(signal, { vaultId: ownVaultId })).filter(item => item.tag.slice(4, 36) === row.deviceId).map(item => [item.tag, item]));
        if (tags.some(tag => !own.has(tag))) throw Error(REMOVE_INVALID);
        const client = storage(row, (name, authSignal) => authorizeDelete(name, authSignal, row.visibility));
        let removed = 0, failed = 0;
        for (const tag of tags) {
          signal.throwIfAborted();
          const item = own.get(tag);
          if (readers.isHeld(row.repository, item.digest)) { failed++; continue; }
          let outcome = null;
          try {
            outcome = await client.deleteSnapshot({ digest: item.digest, tag }, signal);
            if (outcome.digestGone && !outcome.tagGone && typeof deleteTag === 'function') { try { await deleteTag(row.repository, tag, signal); } catch { /* readback decides */ } outcome = await client.snapshotGone({ digest: item.digest, tag }, signal); }
          } catch (error) { if (signal.aborted) throw error; }
          if (outcome?.removed) { removed++; row.progress.completedFiles++; } else failed++;
        }
        row.snapshotCount = Math.max(0, (row.snapshotCount ?? own.size) - removed);
        if (Number.isSafeInteger(row.tagCount)) row.tagCount = Math.max(0, row.tagCount - removed);
        // With the verified snapshot gone, the next backup publishes a fresh one instead of reusing it.
        if (row.lastResult?.tag && tags.includes(row.lastResult.tag) && !failed) row.lastResult = null;
        row.state = 'idle'; return { removed, failed };
      }, true, 'remove');
    },
    list(id) { return exclusive(id, async (_current, row, signal) => {
      row.state = 'discovering';
      const value = row.previousRepositories?.length ? await listChain(row, storage, signal) : await storage(row).list(signal);
      row.state = 'idle'; return value;
    }, false); },
    restore(id, digest) {
      return exclusive(id, async (_current, row, signal) => {
        if (!/^sha256:[a-f0-9]{64}$/.test(digest)) throw Error('Invalid snapshot digest.');
        const selected = await chooseRestore(); if (!selected) { row.state = 'idle'; return { cancelled: true }; }
        signal.throwIfAborted(); await physical(selected); row.state = 'restoring';
        step(row, 'restoring', { phase: 'downloading-restore' });
        // Pruning anywhere in this process leaves a snapshot alone while it is being restored.
        const repository = row.previousRepositories?.length
          ? (await listChain(row, storage, signal)).find(item => item.digest === digest)?.repository : row.repository;
        if (!repository) throw Error('Invalid snapshot digest.');
        const releaseRead = readers.hold(repository, digest);
        let staged; try { staged = await stageRevision(storage({ ...row, repository }), digest, signal, row); } finally { releaseRead(); }
        const restoredVaultId = staged.revision.snapshot.vaultId;
        const destination = path.join(selected, `restored-vault-${randomUUID().slice(0, 8)}`);
        try {
          signal.throwIfAborted();
          await fs.mkdir(destination, { mode: 0o700 });
          row.restoreRecovery = { destination, complete: false }; await save();
          const owned = identity(await fs.lstat(destination));
          const files = [...staged.revision.snapshot.files].sort((a, b) => Number(a.path === 'vault.json') - Number(b.path === 'vault.json'));
          for (const entry of files) {
            signal.throwIfAborted();
            if (identity(await fs.lstat(destination)) !== owned) throw Error(ERROR);
            const content = await fs.readFile(path.join(staged.staging, entry.path), { signal });
            if (`sha256:${hash(content)}` !== entry.digest) throw Error(ERROR);
            await createFile(destination, entry.path, content);
            await releaseStagedObject(staged.staging, staged.verified.get(entry.path));
            active.arm();
          }
          signal.throwIfAborted(); row.restoreRecovery.complete = true;
          row.state = 'idle'; return { restored: true, requiresUnlock: true, destination, vaultId: restoredVaultId };
        } finally { await fs.rm(staged.staging, { recursive: true }); }
      }, false);
    },
    async pause(id) {
      await load();
      if (active && active.id !== id) throw Error('This operation belongs to another vault.');
      if (!active || active.kind !== 'sync' || active.settled) return { pausing: false };
      const operation = active;
      operation.pauseRequested = true;
      operation.pausePromise ??= new Promise(resolve => { operation.resumePause = resolve; });
      clearTimeout(operation.timer); operation.timer = null;
      const row = rows[operation.key];
      row.state = 'paused'; row.paused = { at: now(), progress: row.progress ? structuredClone(row.progress) : null }; row.lastError = null;
      await save();
      return { pausing: true };
    },
    async resume(id) {
      await load();
      if (active && active.id !== id) throw Error('This operation belongs to another vault.');
      if (active) {
        const operation = active;
        if (operation.kind !== 'sync' || !operation.pauseRequested || operation.settled) throw Error('Wait for the current registry operation.');
        delete rows[operation.key].paused;
        operation.pauseRequested = false;
        operation.resumePause?.(); operation.pausePromise = null; operation.resumePause = null;
        operation.arm?.();
        await save();
        const result = operation.completion ? await operation.completion : undefined;
        return { resumed: true, result };
      }
      const current = context(id, true), row = rows[current.key];
      if (!row?.paused) return { resumed: false, status: await status(id) };
      const result = await service.sync(id);
      return { resumed: true, result };
    },
    async cancel(id, { backupOnly = false } = {}) {
      if (backupOnly && active && active.kind !== 'sync') throw Error('No backup is running for this drive.');
      if (active && active.id !== id) throw Error('This operation belongs to another vault.');
      if (!active) {
        await load(); const current = context(id, true), row = rows[current.key];
        if (row?.paused) {
          row.cancelledBackup = stoppedBackup(now(), row.paused.progress);
          delete row.paused; row.state = 'cancelled'; row.interrupted = false; row.lastError = null;
          await save(); return { cancelling: false, state: 'cancelled' };
        }
        return { cancelling: false };
      }
      active.pauseRequested = false;
      active.resumePause?.(); active.pausePromise = null; active.resumePause = null;
      delete rows[active.key].paused;
      active.controller.abort();
      if (active?.settled) {
        const operation = active;
        if (!operation.releasing) operation.releasing = (async () => {
          try {
            for (const leaseId of [...operation.leases]) await release(id, { leaseId }, operation);
            // A lease still on its way from the drive is waited for briefly; if it never arrives, ownership stays explicit.
            await settleLate(operation, lateLeaseWaitMs);
            if (operation.leases.size || operation.late.size) return;
            rows[operation.key].state = 'cancelled'; rows[operation.key].interrupted = false; rows[operation.key].lastError = null;
            if (active === operation) active = null;
            await save();
          } finally { operation.releasing = null; }
        })();
        await operation.releasing;
      }
      return { cancelling: Boolean(active) };
    },
    async tick({ background = false } = {}) {
      await load(); if (active || configuring || ticking || (background && registrationError)) return;
      ticking = true;
      try {
        for (const [id] of contexts()) {
          const raw = contexts(id); if (!raw?.storageDir || raw.transport !== 'folder') continue;
          const current = context(id), row = rows[current.key];
          if (background && (!row?.schedule.enabled || !row.schedule.background || row.interrupted)) continue;
          if (row?.state === 'paused' && Number.isFinite(row.resumeAt) && row.resumeAt <= now()) {
            // A paused backup resumes once, whatever its schedule; a new pause sets a new resume time.
            delete row.resumeAt; await save();
            try { await service.sync(id); } catch { /* The row records the outcome. */ }
            await save(); return true;
          }
          // A backup paused by the person stays paused through every schedule until they resume it.
          if (row?.paused) continue;
          if (!row?.schedule.enabled || !row.nextDue || row.nextDue > now()) continue;
          const due = row.retryOccurrence ?? row.nextDue;
          if (row.retryOccurrence === undefined && row.schedule.missed === 'skip' && now() - due > 5 * 60000) { row.nextDue = nextRegistryRun(row.schedule, now()); await save(); continue; }
          try { await service.sync(id); row.nextDue = nextRegistryRun(row.schedule, now(), registryOccurrence(row.schedule, due)); delete row.retryOccurrence; }
          catch {
            if (row.state === 'cancelled') {
              row.nextDue = nextRegistryRun(row.schedule, now(), registryOccurrence(row.schedule, due));
              delete row.retryOccurrence;
            } else if (row.state !== 'paused') { row.retryOccurrence = due; row.nextDue = now() + row.schedule.retryMinutes * 60000; }
          }
          await save(); return true;
        }
      } finally { ticking = false; }
    },
    get activeSessionId() { return active?.id ?? null; },
    get personPaused() { return active?.pauseRequested === true; },
    get pending() { return Boolean(active) || configuring || ticking; },
    close() { if (active || configuring || ticking) throw Error('Registry synchronization or native snapshot release is still pending.'); },
  };
  // A finished synchronization may have published a snapshot, so listeners (the repository catalogue) learn about it.
  const rawSync = service.sync;
  service.sync = id => rawSync(id).finally(() => { try { onChanged(); } catch { /* A listener must never break synchronization. */ } });
  return service;
}
