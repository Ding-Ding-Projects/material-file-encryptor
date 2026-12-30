import { backupRepositoryName } from '../registry-backup-all.js';
import { DEFAULT_REGISTRY_SCHEDULE } from '../registry-schedule.js';
import { createHash } from 'node:crypto';
import { validateAutoBackupPatch } from './settings.js';

/** After a failure a drive waits 1, 5 and 15 minutes, then once an hour. */
export const RETRY_MINUTES = Object.freeze([1, 5, 15, 60]);
export const SHARED_REPOSITORY = 'material-file-encryptor-storage';
const SIGN_IN_CACHE_MS = 5 * 60000;
const NAMESPACE = /^[a-z0-9][a-z0-9_-]{1,38}$/;
const PAUSED = /paused while you used the drive/i;
const PAUSED_BY_USER = /Backup paused\. Resume it when you are ready\./;

const wantsBackground = settings => settings.enabled && settings.noticeAcknowledged && settings.whileClosed;

// Secondary session IDs change on restart. Keep their switches tied to the encrypted folder.
function driveKey(item) {
  if (!item?.storageDir || item.sessionId === 'main') return item?.sessionId;
  return 'drive-' + createHash('sha256').update(item.storageDir.toLowerCase()).digest('hex').slice(0, 58);
}

function enabledFor(current, item) {
  const key = driveKey(item);
  const saved = current.drives[key] ?? current.drives[item.sessionId];
  if (saved) return saved.enabled;
  // An old opt-out with no matching live session cannot safely be attributed to one new session.
  return item.sessionId === 'main' || !Object.entries(current.drives).some(([id, row]) =>
    id !== 'main' && !/^drive-[a-f0-9]{58}$/.test(id) && !row.enabled);
}

/**
 * Automatic backup. It decides WHEN a drive backs up and leaves HOW to the registry sync service, which already
 * owns snapshots, incremental upload, yielding to the drive and pruning. Triggers:
 *   - changes: a backup about idleDelay after the drive's last change
 *   - a periodic check every intervalMinutes, which also catches anything missed
 *   - lock (and app close) when changes are pending
 *   - reconnect, for drives that were waiting for a connection
 * One drive backs up at a time. Nothing is uploaded until the person is signed in and has acknowledged the
 * public-repository notice once. A drive whose row switch is off is never backed up automatically.
 *
 *   sync      createRegistrySyncService instance: status, configure, sync, pending
 *   docker    inspectRegistrySignIn, ensurePublicRepository
 *   drives()  [{ sessionId, name, storageDir, transport }]
 *   settings  createAutoBackupSettings instance
 *   online()  false while the computer has no network
 */
export function createAutoBackup({ sync, docker, drives, settings, online = () => true, busy = () => false, now = Date.now, onChanged = () => {} }) {
  const state = new Map();
  let updating = Promise.resolve();
  let running = null, ticking = false, signIn = { at: 0, value: null }, wasOnline = true;
  const drive = id => { if (!state.has(id)) state.set(id, { revision: 0, attempt: null, dirty: false, dueAt: null, failures: 0, retryAt: null, phase: 'idle', lastError: null, lastAttempt: null }); return state.get(id); };
  const changed = () => { try { onChanged(); } catch { /* a listener never changes backup */ } };

  async function account(force = false) {
    if (!force && signIn.value && now() - signIn.at < SIGN_IN_CACHE_MS) return signIn.value;
    let value = null;
    try { const inspection = await docker.inspectRegistrySignIn(); if (inspection?.state === 'signed-in' && typeof inspection.account === 'string' && NAMESPACE.test(inspection.account.toLowerCase())) value = inspection.account.toLowerCase(); }
    catch { value = null; }
    signIn = { at: now(), value }; return value;
  }
  function eligible(item) { return item && item.storageDir && (!item.transport || item.transport === 'folder'); }

  /** Picks the repository for a drive that has no destination yet, and makes sure it exists as public. */
  async function destination(item, name, layout) {
    const repository = layout === 'per-drive' ? `${name}/${backupRepositoryName(item.name)}` : `${name}/${SHARED_REPOSITORY}`;
    await docker.ensurePublicRepository(repository);
    return repository;
  }

  function begin(sessionId, revision) {
    const entry = drive(sessionId);
    running = sessionId;
    entry.attempt = { revision };
    entry.phase = 'backing-up';
    entry.lastAttempt = now();
    entry.lastError = null;
    changed();
  }

  // A verified snapshot can only cover changes known when its preparation began.
  function finish(entry) {
    if (entry.attempt?.revision === entry.revision) {
      entry.dirty = false;
      entry.dueAt = null;
    }
    entry.attempt = null;
    Object.assign(entry, { failures: 0, retryAt: null, phase: entry.dirty ? 'waiting-idle' : 'idle', lastError: null });
  }

  function cancelled(entry) {
    // Do not turn Cancel into an immediate retry. A later edit or the next
    // scheduled run still picks up writes that have not been backed up.
    entry.cancelledRevision = entry.revision;
    entry.dueAt = null;
    Object.assign(entry, { attempt: null, phase: 'idle', lastError: null, retryAt: null, failures: 0 });
  }

  async function backUp(item, current, name) {
    const entry = drive(item.sessionId);
    begin(item.sessionId, entry.revision);
    try {
      let saved = await sync.status(item.sessionId);
      if (!saved.configured) {
        const repository = await destination(item, name, current.settings.repositoryLayout);
        // Automatic backup decides the timing itself, so the saved interval schedule stays off.
        await sync.configure(item.sessionId, { repository, visibility: 'public', schedule: { ...DEFAULT_REGISTRY_SCHEDULE, enabled: false } });
        saved = await sync.status(item.sessionId);
      } else if (saved.configuration.visibility === 'public') await docker.ensurePublicRepository(saved.configuration.repository);
      await sync.sync(item.sessionId);
      finish(entry);
    } catch (error) {
      if (error?.code === 'BACKUP_CANCELLED') { cancelled(entry); return { cancelled: true }; }
      const message = String(error?.message || 'The backup did not finish.').slice(0, 300);
      if (PAUSED_BY_USER.test(message)) { entry.phase = 'paused'; entry.lastError = null; return; }
      // Using the drive pauses a backup; the sync service resumes it, and the change stays pending meanwhile.
      if (PAUSED.test(message)) {
        entry.phase = 'paused';
        if (entry.attempt.revision === entry.revision) entry.dueAt = now() + current.settings.idleDelaySeconds * 1000;
        return;
      }
      entry.failures++;
      entry.retryAt = now() + RETRY_MINUTES[Math.min(entry.failures, RETRY_MINUTES.length) - 1] * 60000;
      entry.phase = online() ? 'needs-attention' : 'waiting-connection';
      entry.lastError = message;
    } finally { running = null; changed(); }
  }

  function due(entry, saved, current) {
    const time = now();
    if (entry.retryAt) return entry.retryAt <= time;
    if (entry.dirty && entry.dueAt !== null) return entry.dueAt <= time;
    if (entry.dirty && !saved?.cancelledBackup) return false;
    const last = Date.parse(saved?.lastResult?.verifiedAt ?? '');
    const attempted = Math.max(entry.lastAttempt ?? 0, saved?.cancelledAt ?? 0);
    return !Number.isFinite(last) ? attempted + current.settings.intervalMinutes * 60000 <= time || !attempted
      : Math.max(last, attempted) + current.settings.intervalMinutes * 60000 <= time;
  }

  const service = {
    async initialize() {
      const current = await settings.get();
      await sync.initialize({ automatic: wantsBackground(current.settings) });
    },
    /** The drive wrote something. A backup follows once it has been quiet for the idle delay. */
    async noteChange(sessionId) {
      const entry = drive(sessionId);
      const revision = ++entry.revision;
      const writtenAt = now();
      entry.dirty = true;
      entry.dueAt = null;
      if (entry.phase === 'idle') entry.phase = 'waiting-idle';
      const current = await settings.get();
      if (entry.revision !== revision || entry.cancelledRevision === revision || !entry.dirty || entry.dueAt !== null) return;
      entry.dueAt = writtenAt + current.settings.idleDelaySeconds * 1000;
      changed();
    },
    /** The drive locked. With changes pending and back-up-on-lock on, it backs up at the next check. */
    async noteLock(sessionId) {
      const current = await settings.get(); const entry = drive(sessionId);
      if (current.settings.onLock && entry.dirty && entry.cancelledRevision !== entry.revision) { entry.dueAt = now(); changed(); }
    },
    /** Drives with changes not yet backed up, for the close flow. */
    pendingChanges() { return [...state].filter(([, entry]) => entry.dirty).map(([id]) => id); },
    async tick({ background = false } = {}) {
      if (ticking || running) return;
      ticking = true;
      try {
        const isOnline = online();
        if (isOnline && !wasOnline) for (const entry of state.values()) if (entry.phase === 'waiting-connection') entry.retryAt = now();
        wasOnline = isOnline;
        const current = await settings.get();
        if (!current.settings.enabled || !current.settings.noticeAcknowledged || !isOnline || busy() || sync.pending) return;
        if (background && (!current.settings.whileClosed || !sync.background?.active)) return;
        const name = await account(background); if (!name) return;
        for (const item of drives()) {
          if (!eligible(item) || !enabledFor(current, item)) continue;
          let saved = null; try { saved = await sync.status(item.sessionId); } catch { continue; }
          if (running || sync.pending) break;
          if (saved?.paused || saved?.state === 'paused') continue;
          if (background && (saved?.state === 'incomplete' || saved?.state === 'native-release-unverified' ||
            saved?.configuration?.schedule?.enabled || (saved?.configured && !saved.configuration.repository.toLowerCase().startsWith(`${name}/`)))) continue;
          // A drive backing up to a private repository keeps working only through its own schedule.
          if (saved?.configured && saved.configuration.visibility === 'private') continue;
          if (!due(drive(item.sessionId), saved, current)) continue;
          const latest = await settings.get();
          if (!latest.settings.enabled || !latest.settings.noticeAcknowledged || !enabledFor(latest, item) ||
            running || sync.pending || busy() || !online()) return;
          if (background && (!latest.settings.whileClosed || !sync.background.active)) return;
          if (!due(drive(item.sessionId), saved, latest)) continue;
          await backUp(item, latest, name);
          break;
        }
      } finally { ticking = false; }
    },
    /**
     * Backs up drives with pending changes before the app closes, when back-up-on-lock is on. It stops starting new
     * drives once the deadline passes; the caller decides what to do with a backup still running then.
     */
    async flush(deadline) {
      const current = await settings.get();
      if (!current.settings.enabled || !current.settings.onLock || !current.settings.noticeAcknowledged || !online()) return { started: 0 };
      const name = await account(); if (!name) return { started: 0 };
      let started = 0;
      for (const id of service.pendingChanges()) {
        if (now() >= deadline || running || sync.pending) break;
        const item = drives().find(value => value.sessionId === id);
        if (!eligible(item) || !enabledFor(current, item)) continue;
        try { if ((await sync.status(id))?.paused) continue; } catch { /* status is advisory; backUp reports real failures */ }
        if (running || sync.pending || now() >= deadline) break;
        if (!drive(id).dirty || drive(id).cancelledRevision === drive(id).revision) continue;
        started++; await backUp(item, current, name);
      }
      return { started };
    },
    /** Runs one drive now, whatever its schedule. Sign-in and the notice are still required. */
    async backUpNow(sessionId) {
      const current = await settings.get();
      if (!current.settings.noticeAcknowledged) throw Error('Read the public repository notice first.');
      const name = await account(true); if (!name) throw Error('Sign in to Docker Hub first.');
      const item = drives().find(value => value.sessionId === sessionId);
      if (!eligible(item)) throw Error('This drive has no encrypted storage folder to back up.');
      if (running || sync.pending) throw Error('Wait for the current backup to finish.');
      const outcome = await backUp(item, current, name);
      const entry = drive(sessionId); if (entry.lastError) throw Error(entry.lastError);
      const status = await service.status();
      return outcome?.cancelled ? { ...status, cancelled: true } : status;
    },
    /** Pauses a running upload at its next safe boundary; already uploaded parts stay on the registry. */
    pause(sessionId) { return sync.pause(sessionId); },
    /** Resumes a paused backup and continues from the parts already uploaded. */
    async resume(sessionId) {
      const entry = drive(sessionId);
      const saved = await sync.status(sessionId);
      if (!saved?.paused) return sync.resume(sessionId);
      // A live pause resumes the original operation. Its owner alone settles that attempt.
      if (running === sessionId && saved.activeOperation?.sessionId === sessionId) return sync.resume(sessionId);
      if (running) throw Error('Wait for the current backup to finish.');
      // After a restart the registry prepares a fresh snapshot. An external live upload has no known revision.
      begin(sessionId, saved.activeOperation ? null : entry.revision);
      try {
        const outcome = await sync.resume(sessionId);
        if (outcome.resumed) finish(entry);
        else entry.phase = entry.dirty ? 'waiting-idle' : 'idle';
        return outcome;
      } catch (error) {
        let after = null; try { after = await sync.status(sessionId); } catch { /* The failure below is already recorded. */ }
        if (after?.paused) { entry.phase = 'paused'; entry.lastError = null; }
        else if (after?.state === 'cancelled') cancelled(entry);
        else { entry.phase = 'needs-attention'; entry.lastError = String(error?.message || error).slice(0, 300); entry.retryAt = now() + RETRY_MINUTES[0] * 60000; entry.failures++; }
        throw error;
      } finally { running = null; changed(); }
    },
    /** Points a drive at its own repository. Its next backup goes there; earlier snapshots stay where they were. */
    async moveToOwnRepository(sessionId) {
      const name = await account(true); if (!name) throw Error('Sign in to Docker Hub first.');
      const item = drives().find(value => value.sessionId === sessionId);
      if (!eligible(item)) throw Error('This drive has no encrypted storage folder to back up.');
      const repository = `${name}/${backupRepositoryName(item.name)}`;
      await docker.ensurePublicRepository(repository);
      const saved = await sync.status(sessionId);
      await sync.configure(sessionId, { repository, visibility: 'public', schedule: saved.configuration?.schedule ?? { ...DEFAULT_REGISTRY_SCHEDULE, enabled: false } });
      const entry = drive(sessionId); entry.revision++; entry.dirty = true; entry.dueAt = now(); changed();
      return service.status();
    },
    async status() {
      const current = await settings.get();
      const name = await account();
      const list = [];
      // One drive backs up at a time; a drive that is due meanwhile says which drive it is waiting for.
      const runningName = running ? (drives().find(value => value.sessionId === running)?.name || '') : null;
      for (const item of drives()) {
        const entry = drive(item.sessionId);
        const attempt = entry.attempt;
        let saved = null; try { saved = await sync.status(item.sessionId); } catch { saved = null; }
        const enabled = enabledFor(current, item);
        const pausedByUser = Boolean(saved?.paused);
        // A backup started by hand or from the storage tools shows too, whatever the drive's automatic switch says.
        // A person-paused operation may remain alive at its safe boundary, so the pause wins over that live operation.
        const syncing = !pausedByUser && (running === item.sessionId || (saved?.activeOperation?.sessionId === item.sessionId && Boolean(saved.progress)));
        // A paused run resumed through the storage tools settles here instead of leaving the row stuck as paused.
        if (!syncing && !pausedByUser && entry.phase === 'paused' && entry.attempt === attempt) {
          const verifiedAt = Date.parse(saved?.lastResult?.verifiedAt ?? '');
          if (Number.isFinite(verifiedAt) && verifiedAt >= (entry.lastAttempt ?? 0)) finish(entry);
          else if (saved?.state !== 'paused') entry.phase = entry.dirty ? 'waiting-idle' : 'idle';
        }
        const phase = !eligible(item) ? 'unavailable' : syncing ? 'backing-up' : pausedByUser ? 'paused' : !enabled ? 'off' : entry.phase;
        const queuedBehind = running && running !== item.sessionId && eligible(item) && enabled && !pausedByUser && ['idle', undefined].includes(entry.phase) && (entry.dirty || !saved?.lastResult) ? (runningName || 'another drive') : null;
        list.push({ sessionId: item.sessionId, name: item.name || '', enabled, phase, pausedByUser, queuedBehind, dirty: entry.dirty, dueAt: entry.dueAt, retryAt: entry.retryAt, failures: entry.failures,
          lastError: entry.lastError ?? saved?.lastError ?? null, lastBackup: saved?.lastResult?.verifiedAt ?? null,
          repository: saved?.configuration?.repository ?? null, visibility: saved?.configuration?.visibility ?? null, deviceId: saved?.deviceId ?? null,
          progress: saved?.progress ?? null, syncState: saved?.state ?? null, cancelledBackup: saved?.cancelledBackup === true, cancelledAt: saved?.cancelledAt ?? null,
          snapshots: saved?.snapshotCount ?? null, tagCount: saved?.tagCount ?? null, lastPrune: saved?.lastPrune ?? null });
      }
      const background = sync.background ?? { active: false, error: null };
      return { settings: current.settings, background, signedIn: Boolean(name), account: name, online: online(), noticeRequired: !current.settings.noticeAcknowledged, running, drives: list };
    },
    async update(patch) {
      const change = validateAutoBackupPatch(patch);
      const operation = updating.then(async () => {
        const previous = (await settings.get()).settings;
        const next = { ...previous, ...change };
        const before = wantsBackground(previous);
        const after = wantsBackground(next);
        if (change.whileClosed && !after) throw Error('Enable automatic backup and acknowledge the public repository notice first.');
        const register = before !== after || (change.whileClosed === true && !sync.background?.active);
        if (register) {
          if (after && !await account(true)) throw Error('Sign in to Docker Hub first.');
          await sync.setAutoBackground(after);
        }
        try { await settings.update(change); }
        catch (error) {
          if (register) await sync.setAutoBackground(before);
          throw error;
        }
        changed();
      });
      updating = operation.catch(() => {});
      await operation;
      return service.status();
    },
    async setDrive(sessionId, enabled) {
      const item = drives().find(value => value.sessionId === sessionId);
      await settings.setDrive(sessionId, enabled, driveKey(item) ?? sessionId);
      if (!enabled) { const entry = drive(sessionId); Object.assign(entry, { retryAt: null, phase: 'idle' }); }
      changed();
      return service.status();
    },
    get running() { return running; },
    get pending() { return Boolean(running) || ticking; },
  };
  return service;
}
