import { formatBytes, formatTime, fill } from '../split-storage/model.js';
import { plainErrorMessage } from '../../../shared/ipc-error.js';

export { formatBytes, formatTime, fill };
export const HUB_DRIVE_METHODS = Object.freeze(['hubDriveFolders', 'hubDriveFoldersDiscard', 'hubCatalogStart', 'hubCatalogStatus', 'hubCatalogCancel', 'hubEnsureRepository', 'hubRestoreSnapshot', 'hubRestoreStatus', 'hubRestorePause', 'hubRestoreCancel',
  'registryLoginStatus', 'recheckRegistryLogin', 'startRegistryLogin', 'cancelRegistryLogin', 'openRegistryLoginPage', 'configureRegistryStorage', 'syncRegistryStorage', 'create', 'unlock']);
export const CHIPS = Object.freeze(['all', 'drives', 'empty', 'public', 'private']);
export const REPOSITORY_SUFFIX = 'material-file-encryptor-storage';
export const DEFAULT_PART_SIZE_BYTES = 80 * 1024 * 1024;
/** Automatic backup owns periodic checks. The separate registry schedule starts disabled. */
export const NEW_DRIVE_SCHEDULE = Object.freeze({ enabled: false, mode: 'interval', intervalMinutes: 60, days: [0, 1, 2, 3, 4, 5, 6], times: ['02:00'], timeZone: 'UTC', missed: 'run-once', retryMinutes: 15, background: false });
/** A drive restored from Docker Hub is linked to its repository with the schedule switched off. */
export const RESTORED_DRIVE_SCHEDULE = Object.freeze({ ...NEW_DRIVE_SCHEDULE, enabled: false });
const REPOSITORY = /^[a-z0-9][a-z0-9_-]{1,38}\/[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*$/;
const DRIVE_NAME_FORBIDDEN = /[\\/:*?"<>|\x00-\x1f]/;

export const validRepository = value => typeof value === 'string' && value.length <= 140 && REPOSITORY.test(value);
export const normalizeDriveName = value => { const text = String(value ?? '').trim(); return text && [...text].length <= 32 && !DRIVE_NAME_FORBIDDEN.test(text) && !/[. ]$/.test(text) ? text : null; };

// ---- Repository list model ---------------------------------------------------------------------------------------

export function chipMatches(chip, repository) {
  if (chip === 'drives') return repository.drives.length > 0;
  if (chip === 'empty') return repository.drives.length === 0;
  if (chip === 'public') return repository.visibility === 'public';
  if (chip === 'private') return repository.visibility === 'private';
  return true;
}
export const chipCounts = repositories => Object.fromEntries(CHIPS.map(chip => [chip, repositories.filter(item => chipMatches(chip, item)).length]));
/** The rows handed to the shared search control: one row for the repository name and one for each drive name or id, so a pattern such as ^owner/ anchors on the name alone. */
export const searchRows = repositories => repositories.flatMap(item => [{ id: item.id, text: item.id }, ...item.drives.flatMap(drive => [drive.name, drive.shortId, drive.id].filter(Boolean).map(text => ({ id: item.id, text })))]);
/** Applies the filter chip, then the set of ids the search matched (null means no search is active). */
export function visibleRepositories(repositories, chip, matchedIds = null) {
  const allowed = matchedIds ? new Set(matchedIds) : null;
  // Repositories that hold drives come first; the host's newest-first order is kept within each group.
  return repositories.filter(item => chipMatches(chip, item) && (!allowed || allowed.has(item.id))).sort((a, b) => Number(b.drives.length > 0) - Number(a.drives.length > 0));
}
/** A plain-text matcher used when the shared search control is not available (and by tests). */
export function plainMatcher(query) { const needle = String(query ?? '').toLocaleLowerCase(); return rows => rows.filter(row => !needle || row.text.toLocaleLowerCase().includes(needle)); }
export function regexMatcher(pattern, flags = 'iu') {
  let expression; try { expression = new RegExp(pattern, flags); } catch { return null; }
  return rows => rows.filter(row => { expression.lastIndex = 0; return expression.test(row.text); });
}

/** The repository a new drive proposes: the account's own default, and what it already holds. */
export function suggestedRepository(account, repositories = []) {
  const repository = `${account}/${REPOSITORY_SUFFIX}`;
  const existing = repositories.find(item => item.id === repository);
  return { repository, exists: Boolean(existing), driveCount: existing?.drives.length ?? 0, visibility: existing?.visibility ?? 'public' };
}
export function allDrives(repositories) { return repositories.flatMap(repository => repository.drives.map(drive => ({ repository, drive }))); }

/** Which message a failed or signed-out catalogue deserves. */
export function catalogProblem(snapshot) {
  if (!snapshot || snapshot.phase !== 'failed') return null;
  if (snapshot.reason === 'SIGN_IN_REQUIRED' || snapshot.reason === 'AUTHENTICATION_REQUIRED') return 'problemSignedOut';
  if (snapshot.reason === 'PROVIDER_UNAVAILABLE' || snapshot.reason === 'TIMEOUT') return 'problemOffline';
  return 'problemOther';
}
export function repositoryProblemKey(error) {
  if (!error) return null;
  return { AUTHENTICATION_REQUIRED: 'repoErrorSignIn', PROVIDER_UNAVAILABLE: 'repoErrorUnavailable', TIMEOUT: 'repoErrorTimeout', UNREADABLE_SNAPSHOTS: 'repoErrorUnreadable' }[error.code] ?? 'repoErrorOther';
}
export const catalogBusy = snapshot => ['listing', 'scanning'].includes(snapshot?.phase);

// ---- Drafts and validation ----------------------------------------------------------------------------------------

export function validateNewDrive(draft) {
  const problems = [];
  if (!validRepository(draft.repository)) problems.push(draft.repository ? 'validationRepositoryName' : 'validationRepository');
  if (normalizeDriveName(draft.driveName) === null) problems.push('validationName');
  if (!/^[D-Z]:?$/i.test(String(draft.driveLetter ?? ''))) problems.push('validationLetter');
  if (draft.credentialMode === 'keyFile') { if (!draft.keyFilePath) problems.push('validationPassword'); }
  else { if (!draft.password) problems.push('validationPassword'); else if (draft.password !== draft.confirmPassword) problems.push('validationMatch'); }
  return problems;
}
export function validateOpenDrive(draft) {
  const problems = [];
  if (!validRepository(draft.repository) || !draft.digest) problems.push('validationRepository');
  if (!/^[D-Z]:?$/i.test(String(draft.driveLetter ?? ''))) problems.push('validationLetter');
  if (draft.credentialMode === 'keyFile') { if (!draft.keyFilePath) problems.push('validationPassword'); }
  else if (!draft.password) problems.push('validationPassword');
  return problems;
}
const samePath = (left, right) => String(left ?? '').replaceAll('/', '\\').replace(/\\+$/, '').toLowerCase() === String(right ?? '').replaceAll('/', '\\').replace(/\\+$/, '').toLowerCase();
async function selectMountedCopy(api, status, storageDir) {
  const matches = row => row?.locked === false && row?.mounted === true && row.storageDir && samePath(row.storageDir, storageDir);
  if (matches(status)) return status;
  const existing = status?.sessions?.find(matches);
  if (!existing) return null;
  if (!existing.sessionId || typeof api.selectSession !== 'function') throw Object.assign(Error('The mounted drive session cannot be selected.'), { code: 'BUSY' });
  const selected = await api.selectSession(existing.sessionId);
  if (!matches(selected) || selected.sessionId !== existing.sessionId) throw Object.assign(Error('The mounted drive session changed before it could be selected.'), { code: 'BUSY' });
  return selected;
}
const letter = value => `${String(value)[0].toUpperCase()}:`;
const credentials = draft => draft.credentialMode === 'keyFile' ? { keyFilePath: draft.keyFilePath } : { password: draft.password };
export function errorKey(error) {
  const code = error?.code ?? /(?:^|: )([A-Z_]{4,})$/.exec(String(error?.message ?? ''))?.[1];
  return { SIGN_IN_REQUIRED: 'errSignIn', AUTHENTICATION_REQUIRED: 'errSignIn', REPOSITORY_CREATE_DENIED: 'errDenied', REPOSITORY_PRIVATE: 'errPrivate', PROVIDER_UNAVAILABLE: 'errProvider', BUSY: 'errBusy', NOT_FOUND: 'restoreNotFound', RESTORE_FAILED: 'restoreFailed' }[code] ?? 'errGeneric';
}
/**
 * Why an unlock stopped. Only the first answer is about the password or key file; every other one names its own
 * cause, so a correct password is never blamed for a busy letter, a missing driver, another open drive or bad data.
 */
export function unlockFailure(error) {
  const message = plainErrorMessage(error, '');
  const key = /^Unlock failed\. Check your password|different credential type/i.test(message) ? 'unlockWrong'
    : /drive letter is already in use|letter is reserved|reserve the selected drive letter/i.test(message) ? 'unlockLetter'
      : /WinFsp|mounted drive is available|requires Windows|driver/i.test(message) ? 'unlockDriver'
        : /Lock the current vault|transition is already in progress/i.test(message) ? 'unlockOtherOpen'
          : /^Wait for |Previous synchronization is stopping|preparing to close/i.test(message) ? 'unlockBusy'
            : /could not be verified|invalid or damaged/i.test(message) ? 'unlockDamaged'
              : /could not be found|Access was denied|storage operation failed/i.test(message) ? 'unlockFolder' : 'unlockOther';
  return { key, reason: key === 'unlockOther' ? message.slice(0, 300) : '' };
}
const stepError = (step, error) => Object.assign(Error(String(error?.message ?? 'failed')), { step, code: error?.code, cause: error });

// ---- Flows ----------------------------------------------------------------------------------------------------------

export const CREATE_STEPS = Object.freeze(['folders', 'vault', 'repository', 'destination', 'sync']);
export const OPEN_STEPS = Object.freeze(['restore', 'unlock', 'destination']);

/**
 * Creates a drive whose storage and cache folders the host allocates. Nothing here ever asks for a folder:
 * `api.chooseFolder` is never called. If the drive itself cannot be created, the unused folders are
 * discarded; once it exists, a later failure keeps it and can be resumed from the failed step.
 * Returns { ok, failedStep, error, folders, resume }.
 */
export async function runCreateFlow({ api, draft, onStep = () => {}, resume = null }) {
  const state = resume ?? { folders: null, done: new Set() };
  const run = async (step, action) => {
    if (state.done.has(step)) return;
    onStep(step, 'working');
    try { await action(); state.done.add(step); onStep(step, 'done'); }
    catch (error) { onStep(step, 'failed', error); throw stepError(step, error); }
  };
  try {
    await run('folders', async () => { state.folders = await api.hubDriveFolders(); });
    await run('vault', async () => {
      try {
        await api.create({ transport: 'folder', storageDir: state.folders.storageDir, cacheDir: state.folders.cacheDir, driveLetter: letter(draft.driveLetter),
          driveName: normalizeDriveName(draft.driveName), // Saved versions and activity records would each be uploaded too, so a backed-up drive starts without them.
          partSizeBytes: draft.partSizeBytes ?? DEFAULT_PART_SIZE_BYTES, fileHistory: false, ...credentials(draft) });
      } catch (error) { await api.hubDriveFoldersDiscard(state.folders.driveId).catch(() => {}); state.done.delete('folders'); state.folders = null; throw error; }
    });
    await run('repository', () => api.hubEnsureRepository(draft.repository));
    await run('destination', () => api.configureRegistryStorage({ repository: draft.repository, visibility: 'public', schedule: { ...NEW_DRIVE_SCHEDULE } }));
    await run('sync', () => api.syncRegistryStorage());
    return { ok: true, folders: state.folders };
  } catch (error) {
    return { ok: false, failedStep: error.step, error, created: state.done.has('vault'), folders: state.folders, resume: state };
  }
}

/**
 * Opens a drive found on Docker Hub. The snapshot is restored into a folder the host allocates (or a parent
 * the user chose under Advanced), then unlocked, then linked to its repository with the schedule off.
 */
export async function runOpenFlow({ api, draft, onStep = () => {}, onProgress = () => {}, resume = null, until = null, setTimer = setInterval, clearTimer = clearInterval, pollMs = 400 }) {
  const state = resume ?? { restored: null, done: new Set() };
  let pausedStatus = null;
  const run = async (step, action) => {
    if (state.done.has(step)) return;
    onStep(step, 'working');
    try { await action(); state.done.add(step); onStep(step, 'done'); }
    catch (error) { onStep(step, 'failed', error); throw stepError(step, error); }
  };
  try {
    await run('restore', async () => {
      const timer = setTimer(() => { api.hubRestoreStatus().then(onProgress, () => {}); }, pollMs);
      try {
        const status = await api.hubRestoreSnapshot({ repository: draft.repository, digest: draft.digest, location: draft.location === 'choose' ? 'choose' : 'automatic' });
        onProgress(status);
        if (status.state === 'paused') { pausedStatus = status; throw Object.assign(Error('paused'), { code: 'PAUSED' }); }
        if (status.state === 'cancelled') throw Object.assign(Error('cancelled'), { code: 'CANCELLED' });
        if (status.state !== 'done') throw Object.assign(Error('restore failed'), { code: status.error?.code ?? 'RESTORE_FAILED' });
        state.restored = status.result;
      } finally { clearTimer(timer); }
    });
    if (until === 'restore') return { ok: true, partial: true, restored: state.restored, resume: state };
    // A drive that is already open keeps its place. If it is this exact local copy, do not ask the native engine to mount it twice.
    let current = null;
    if (typeof api.status === 'function') {
      try { current = await api.status(); }
      catch (error) { throw stepError('unlock', error); }
      if (!current || typeof current.locked !== 'boolean' || typeof current.mounted !== 'boolean')
        throw stepError('unlock', Object.assign(Error('The current drive state could not be checked.'), { code: 'BUSY' }));
      if (current.sessionId && !Array.isArray(current.sessions))
        throw stepError('unlock', Object.assign(Error('The mounted drive sessions could not be checked.'), { code: 'BUSY' }));
    }
    let actualDriveLetter = state.driveLetter ?? current?.driveLetter ?? null;
    let existing = await selectMountedCopy(api, current, state.restored.storageDir).catch(error => { throw stepError('unlock', error); });
    if (!existing && state.done.has('unlock') && current)
      throw stepError('unlock', Object.assign(Error('The restored drive is no longer mounted.'), { code: 'BUSY' }));
    if (!existing && state.session && current?.sessionId && current.sessionId !== state.sessionId) {
      if (!state.sessionId || typeof api.selectSession !== 'function')
        throw stepError('unlock', Object.assign(Error('The original drive session cannot be selected.'), { code: 'BUSY' }));
      try { current = await api.selectSession(state.sessionId); }
      catch (error) { throw stepError('unlock', error); }
      if (current?.sessionId !== state.sessionId || typeof current.locked !== 'boolean' || typeof current.mounted !== 'boolean')
        throw stepError('unlock', Object.assign(Error('The original drive session changed.'), { code: 'BUSY' }));
      existing = await selectMountedCopy(api, current, state.restored.storageDir).catch(error => { throw stepError('unlock', error); });
    }
    if (existing) {
      actualDriveLetter = existing.driveLetter ?? actualDriveLetter;
      state.sessionId = existing.sessionId ?? state.sessionId;
      state.done.add('unlock'); state.session = true; onStep('unlock', 'done');
    } else {
      if (state.session && current?.locked === false && !samePath(current.storageDir, state.restored.storageDir))
        throw stepError('unlock', Object.assign(Error('The original drive session is now in use by another drive.'), { code: 'BUSY' }));
      if (current && current.locked === false && !samePath(current.storageDir, state.restored.storageDir) && typeof api.addSession === 'function') {
        await run('session', async () => { current = await api.addSession(); state.sessionId = current?.sessionId ?? null; }); state.session = true;
      }
      try {
        const alreadyUnlocked = state.done.has('unlock');
        state.sessionId = current?.sessionId ?? state.sessionId;
        await run('unlock', () => api.unlock({ transport: 'folder', storageDir: state.restored.storageDir, cacheDir: state.restored.cacheDir, driveLetter: letter(draft.driveLetter),
          driveName: normalizeDriveName(draft.driveName ?? state.restored.driveName), ...credentials(draft) }));
        if (!alreadyUnlocked) actualDriveLetter = letter(draft.driveLetter);
      } catch (error) {
        // The native request may mount successfully even if its response is lost. Read the live state before offering another Unlock.
        const status = await Promise.resolve(api.status?.()).catch(() => null);
        const mounted = await selectMountedCopy(api, status, state.restored.storageDir).catch(() => null);
        if (!mounted) throw error;
        state.done.add('unlock'); state.session = true; state.sessionId = mounted.sessionId ?? state.sessionId; actualDriveLetter = mounted.driveLetter ?? null; onStep('unlock', 'done');
      }
    }
    state.driveLetter = actualDriveLetter ?? letter(draft.driveLetter);
    try {
      await run('destination', () => api.configureRegistryStorage({ repository: draft.repository, visibility: state.restored.visibility === 'private' ? 'private' : 'public', schedule: { ...RESTORED_DRIVE_SCHEDULE } }));
    } catch (error) {
      // The drive is restored, unlocked and mounted; only its Docker Hub link is left. That is its own outcome, not a
      // failed unlock, so the person is never told that a correct password was wrong.
      return { ok: true, restored: state.restored, driveLetter: state.driveLetter, linked: false, linkError: error, resume: state };
    }
    return { ok: true, restored: state.restored, driveLetter: state.driveLetter, linked: true, resume: state };
  } catch (error) {
    if (pausedStatus) return { ok: false, paused: true, progress: pausedStatus, resume: state };
    return { ok: false, failedStep: error.step, error, cancelled: error.code === 'CANCELLED', restored: state.restored, resume: state };
  }
}

export const RESTORE_PHASES = Object.freeze(['reading', 'downloading', 'checking', 'writing']);
// Each file costs a request of its own, so it counts for this many bytes of work on top of its size.
const REQUEST_WEIGHT = 256 * 1024;
export const formatCount = value => Math.max(0, Math.trunc(Number(value) || 0)).toLocaleString('en-US');
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0)), two = value => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600), minutes = Math.floor(total / 60) % 60;
  return (hours ? hours + ':' + two(minutes) : String(minutes)) + ':' + two(total % 60);
}

/**
 * Figures the restore screen derives from one status report. A figure that cannot be known yet is null.
 * The percentage and the time left cover the downloading step, the only one whose length is known ahead.
 */
export function restoreView(progress, now = Date.now()) {
  const number = value => Number.isFinite(value) && value > 0 ? value : 0;
  const phase = RESTORE_PHASES.includes(progress?.phase) ? progress.phase : 'reading';
  const totalFiles = number(progress?.totalFiles), totalBytes = number(progress?.totalBytes);
  const files = Math.min(number(progress?.completedFiles), totalFiles || Infinity), bytes = number(progress?.receivedBytes ?? progress?.completedBytes);
  const elapsed = Number.isFinite(progress?.startedAt) ? Math.max(0, (now - progress.startedAt) / 1000) : null;
  const total = totalBytes + totalFiles * REQUEST_WEIGHT, done = Math.min(total, bytes + files * REQUEST_WEIGHT);
  const downloading = phase === 'downloading', spent = downloading && Number.isFinite(progress?.phaseStartedAt) ? Math.max(0, (now - progress.phaseStartedAt) / 1000) : 0;
  const measured = downloading && spent >= 3 && bytes > 0;
  let fraction = null;
  if (downloading && total) fraction = done / total;
  else if (phase === 'writing' && totalFiles) fraction = Math.min(1, number(progress?.writtenFiles) / totalFiles);
  return { phase, totalFiles, totalBytes, files, bytes, elapsed, fraction, percent: fraction === null ? null : Math.floor(fraction * 100),
    bytesPerSecond: measured ? bytes / spent : null, filesPerSecond: measured ? files / spent : null,
    secondsLeft: measured && done < total ? spent * (total - done) / done : null,
    manySmallFiles: totalFiles >= 200 && totalBytes / totalFiles < 1024 * 1024 };
}
