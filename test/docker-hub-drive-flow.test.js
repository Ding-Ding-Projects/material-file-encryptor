import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { HUB_DRIVE_COPY } from '../src/renderer/features/docker-hub-drive/copy.js';
import {
  runCreateFlow, runOpenFlow, validateNewDrive, validateOpenDrive, suggestedRepository, CHIPS, chipMatches, chipCounts, searchRows, visibleRepositories,
  plainMatcher, regexMatcher, catalogProblem, repositoryProblemKey, errorKey, unlockFailure, NEW_DRIVE_SCHEDULE, RESTORED_DRIVE_SCHEDULE, normalizeDriveName, DEFAULT_PART_SIZE_BYTES, allDrives
} from '../src/renderer/features/docker-hub-drive/model.js';

const DATA_ROOT = path.resolve('C:\\Users\\you\\AppData\\Roaming\\App\\Drives');
function fakeApi(overrides = {}) {
  const calls = [];
  const api = {
    calls,
    chooseFolder: async () => { calls.push(['chooseFolder']); return null; },
    hubDriveFolders: async () => { calls.push(['folders']); return { driveId: 'a1b2c3d4e5f60718', storageDir: path.join(DATA_ROOT, 'a1b2c3d4e5f60718', 'storage'), cacheDir: path.join(DATA_ROOT, 'a1b2c3d4e5f60718', 'cache'), ownerOnly: true }; },
    hubDriveFoldersDiscard: async id => { calls.push(['discard', id]); return { discarded: true }; },
    create: async options => { calls.push(['create', options]); return {}; },
    hubEnsureRepository: async repository => { calls.push(['ensure', repository]); return { repository, created: true, visibility: 'public' }; },
    configureRegistryStorage: async configuration => { calls.push(['configure', configuration]); return {}; },
    syncRegistryStorage: async () => { calls.push(['sync']); return {}; },
    hubRestoreSnapshot: async selection => { calls.push(['restore', selection]); return { state: 'done', result: { driveId: 'ffffeeeeddddcccc', storageDir: path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage'), cacheDir: path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'cache'), vaultId: 'a'.repeat(32), driveName: 'Work files', visibility: 'public' } }; },
    hubRestoreStatus: async () => ({ state: 'downloading', completedFiles: 1, completedBytes: 10 }),
    hubRestorePause: async () => ({ state: 'paused' }),
    hubRestoreCancel: async () => ({}),
    unlock: async options => { calls.push(['unlock', options]); return {}; },
    ...overrides
  };
  return api;
}
const draft = (extra = {}) => ({ repository: 'pat/material-file-encryptor-storage', driveName: 'Work files', driveLetter: 'M:', credentialMode: 'password', password: 'correct horse', confirmPassword: 'correct horse', ...extra });

test('an already mounted restored folder is not unlocked again', async () => {
  const storageDir = path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage');
  const api = fakeApi({ status: async () => ({ locked: false, mounted: true, storageDir, driveLetter: 'N:' }) });
  const result = await runOpenFlow({ api, draft: draft({ digest: 'sha256:' + 'a'.repeat(64) }) });
  assert.equal(result.ok, true);
  assert.equal(result.driveLetter, 'N:');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 0);
});

test('a restored folder mounted in another session is selected instead of unlocked again', async () => {
  const storageDir = path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage');
  const mounted = { sessionId: 'existing', locked: false, mounted: true, storageDir, driveLetter: 'P:' };
  const api = fakeApi({ status: async () => ({ sessionId: 'main', locked: true, mounted: false, sessions: [mounted] }),
    selectSession: async id => { api.calls.push(['selectSession', id]); return mounted; } });
  const result = await runOpenFlow({ api, draft: draft({ digest: 'sha256:' + 'a'.repeat(64) }) });
  assert.equal(result.ok, true);
  assert.equal(result.driveLetter, 'P:');
  assert.deepEqual(api.calls.filter(call => call[0] === 'selectSession'), [['selectSession', 'existing']]);
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 0);
});

test('an existing mounted session that cannot be selected is never unlocked a second time', async () => {
  const storageDir = path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage');
  const mounted = { sessionId: 'existing', locked: false, mounted: true, storageDir, driveLetter: 'P:' };
  const api = fakeApi({ status: async () => ({ sessionId: 'main', locked: true, mounted: false, sessions: [mounted] }),
    selectSession: async () => { throw Error('selection busy'); } });
  const result = await runOpenFlow({ api, draft: draft({ digest: 'sha256:' + 'a'.repeat(64) }) });
  assert.equal(result.ok, false);
  assert.equal(result.failedStep, 'unlock');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 0);
});

test('a failed drive status lookup does not risk issuing another unlock', async () => {
  const api = fakeApi({ status: async () => { throw Error('status unavailable'); } });
  const result = await runOpenFlow({ api, draft: draft({ digest: 'sha256:' + 'a'.repeat(64) }) });
  assert.equal(result.ok, false);
  assert.equal(result.failedStep, 'unlock');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 0);
});

test('an incomplete session inventory does not risk issuing another unlock', async () => {
  const api = fakeApi({ status: async () => ({ sessionId: 'main', locked: true, mounted: false }) });
  const result = await runOpenFlow({ api, draft: draft({ digest: 'sha256:' + 'a'.repeat(64) }) });
  assert.equal(result.ok, false);
  assert.equal(result.failedStep, 'unlock');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 0);
});

test('a lost unlock response discovers and selects the copy mounted in another session', async () => {
  const storageDir = path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage');
  const mounted = { sessionId: 'existing', locked: false, mounted: true, storageDir, driveLetter: 'P:' };
  let reads = 0;
  const api = fakeApi({ status: async () => (++reads === 1 ? { locked: true, mounted: false, sessions: [] } : { locked: true, mounted: false, sessions: [mounted] }),
    unlock: async () => { api.calls.push(['unlock']); throw Error('response lost'); },
    selectSession: async id => { api.calls.push(['selectSession', id]); return mounted; } });
  const result = await runOpenFlow({ api, draft: draft({ digest: 'sha256:' + 'a'.repeat(64) }) });
  assert.equal(result.ok, true);
  assert.equal(result.driveLetter, 'P:');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 1);
  assert.deepEqual(api.calls.filter(call => call[0] === 'selectSession'), [['selectSession', 'existing']]);
});

test('retrying the repository link retains the mounted session drive letter', async () => {
  const storageDir = path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage');
  const mounted = { sessionId: 'existing', locked: false, mounted: true, storageDir, driveLetter: 'P:' };
  let links = 0;
  const api = fakeApi({ status: async () => ({ sessionId: 'main', locked: true, mounted: false, sessions: [mounted] }),
    selectSession: async () => mounted,
    configureRegistryStorage: async () => { if (++links === 1) throw Error('temporary'); } });
  const input = draft({ digest: 'sha256:' + 'a'.repeat(64), driveLetter: 'M:' });
  const first = await runOpenFlow({ api, draft: input });
  const second = await runOpenFlow({ api, draft: input, resume: first.resume });
  assert.equal(first.linked, false);
  assert.equal(second.linked, true);
  assert.equal(second.driveLetter, 'P:');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 0);
});

test('a failed unlock retries in its original session after another session is selected', async () => {
  const storageDir = path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage');
  let selected = 'main', attempts = 0;
  const session = () => selected === 'main'
    ? { sessionId: 'main', locked: false, mounted: true, storageDir: 'D:\\other', sessions: [] }
    : { sessionId: 'new', locked: true, mounted: false, sessions: [] };
  const api = fakeApi({ status: async () => session(), addSession: async () => { selected = 'new'; return session(); },
    selectSession: async id => { api.calls.push(['selectSession', id]); selected = id; return session(); },
    unlock: async () => { api.calls.push(['unlock', selected]); if (++attempts === 1) throw Error('incorrect key'); } });
  const input = draft({ digest: 'sha256:' + 'a'.repeat(64) });
  const first = await runOpenFlow({ api, draft: input });
  selected = 'main';
  const second = await runOpenFlow({ api, draft: input, resume: first.resume });
  assert.equal(first.ok, false);
  assert.equal(second.ok, true);
  assert.deepEqual(api.calls.filter(call => call[0] === 'unlock'), [['unlock', 'new'], ['unlock', 'new']]);
  assert.deepEqual(api.calls.filter(call => call[0] === 'selectSession'), [['selectSession', 'new']]);
  assert.equal(first.restored.storageDir, storageDir);
});

test('retry stops if the original session is now occupied by another drive', async () => {
  let selected = 'main', occupied = false;
  const session = () => selected === 'main' || occupied
    ? { sessionId: selected, locked: false, mounted: true, storageDir: 'D:\\other', sessions: [] }
    : { sessionId: selected, locked: true, mounted: false, sessions: [] };
  const api = fakeApi({ status: async () => session(), addSession: async () => { selected = 'new'; return session(); },
    selectSession: async id => { selected = id; return session(); },
    unlock: async () => { api.calls.push(['unlock', selected]); throw Error('incorrect key'); } });
  const input = draft({ digest: 'sha256:' + 'a'.repeat(64) });
  const first = await runOpenFlow({ api, draft: input });
  selected = 'main'; occupied = true;
  const second = await runOpenFlow({ api, draft: input, resume: first.resume });
  assert.equal(second.ok, false);
  assert.equal(second.error.code, 'BUSY');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 1);
});

test('link retry stops if the restored drive is no longer mounted', async () => {
  let mounted = true, links = 0;
  const storageDir = path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage');
  const api = fakeApi({ status: async () => ({ sessionId: 'main', locked: !mounted, mounted, storageDir, driveLetter: 'P:', sessions: [] }),
    configureRegistryStorage: async () => { links++; throw Error('temporary'); } });
  const input = draft({ digest: 'sha256:' + 'a'.repeat(64) });
  const first = await runOpenFlow({ api, draft: input });
  mounted = false;
  const second = await runOpenFlow({ api, draft: input, resume: first.resume });
  assert.equal(first.linked, false);
  assert.equal(second.ok, false);
  assert.equal(links, 1);
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 0);
});

test('creating a Docker Hub drive never asks for a folder and uses the host allocated paths', async () => {
  const api = fakeApi(); const steps = [];
  const result = await runCreateFlow({ api, draft: draft(), onStep: (step, status) => steps.push(`${step}:${status}`) });
  assert.equal(result.ok, true);
  assert.equal(api.calls.some(call => call[0] === 'chooseFolder'), false, 'no folder dialog is ever called');
  const create = api.calls.find(call => call[0] === 'create')[1];
  assert.ok(create.storageDir.startsWith(DATA_ROOT) && create.cacheDir.startsWith(DATA_ROOT), 'both folders are inside the application data area');
  assert.notEqual(create.storageDir, create.cacheDir);
  assert.equal(create.driveLetter, 'M:'); assert.equal(create.partSizeBytes, DEFAULT_PART_SIZE_BYTES); assert.equal(create.password, 'correct horse');
  assert.equal(create.fileHistory, false, 'a new Docker Hub drive starts without file history');
  assert.deepEqual(api.calls.map(call => call[0]), ['folders', 'create', 'ensure', 'configure', 'sync'], 'folders, drive, repository, destination and the first sync, in that order');
  assert.deepEqual(steps.filter(item => item.endsWith('done')), ['folders:done', 'vault:done', 'repository:done', 'destination:done', 'sync:done']);
});

test('new drives leave the separate registry schedule and background task disabled', async () => {
  const api = fakeApi(); await runCreateFlow({ api, draft: draft() });
  const configure = api.calls.find(call => call[0] === 'configure')[1];
  assert.deepEqual(configure, { repository: 'pat/material-file-encryptor-storage', visibility: 'public', schedule: NEW_DRIVE_SCHEDULE });
  assert.equal(configure.schedule.enabled, false); assert.equal(configure.schedule.intervalMinutes, 60); assert.equal(configure.schedule.background, false);
  assert.ok(api.calls.findIndex(call => call[0] === 'configure') < api.calls.findIndex(call => call[0] === 'sync'), 'the destination is saved before the first sync');
});

test('a key file replaces the password and each new drive gets its own folders', async () => {
  const folders = []; let counter = 0;
  const api = fakeApi({ hubDriveFolders: async () => { const id = String(++counter).padStart(16, '0'); folders.push(id); return { driveId: id, storageDir: path.join(DATA_ROOT, id, 'storage'), cacheDir: path.join(DATA_ROOT, id, 'cache') }; } });
  await runCreateFlow({ api, draft: draft({ credentialMode: 'keyFile', keyFilePath: 'C:\\keys\\a.key', password: '' }) });
  await runCreateFlow({ api, draft: draft() });
  const [first, second] = api.calls.filter(call => call[0] === 'create').map(call => call[1]);
  assert.equal(first.keyFilePath, 'C:\\keys\\a.key'); assert.equal(Object.hasOwn(first, 'password'), false);
  assert.notEqual(first.storageDir, second.storageDir); assert.notEqual(first.cacheDir, second.cacheDir);
});

test('a drive that cannot be created discards its unused folders and a retry allocates again', async () => {
  let attempts = 0;
  const api = fakeApi({ create: async () => { if (++attempts === 1) throw Object.assign(Error('That drive letter is taken'), { code: 'X' }); return {}; } });
  const first = await runCreateFlow({ api, draft: draft() });
  assert.equal(first.ok, false); assert.equal(first.failedStep, 'vault'); assert.equal(first.created, false);
  assert.deepEqual(api.calls.filter(call => call[0] === 'discard'), [['discard', 'a1b2c3d4e5f60718']]);
  const second = await runCreateFlow({ api, draft: draft(), resume: first.resume });
  assert.equal(second.ok, true);
  assert.equal(api.calls.filter(call => call[0] === 'folders').length, 2, 'a fresh allocation after the discard');
});

test('a later failure keeps the created drive and resumes from the failed step only', async () => {
  let syncs = 0;
  const api = fakeApi({ syncRegistryStorage: async () => { api.calls.push(['sync']); if (++syncs === 1) throw Object.assign(Error('down'), { code: 'PROVIDER_UNAVAILABLE' }); return {}; } });
  const first = await runCreateFlow({ api, draft: draft() });
  assert.equal(first.ok, false); assert.equal(first.created, true); assert.equal(first.failedStep, 'sync');
  assert.equal(api.calls.some(call => call[0] === 'discard'), false, 'a created drive is never discarded');
  const before = api.calls.length;
  const second = await runCreateFlow({ api, draft: draft(), resume: first.resume });
  assert.equal(second.ok, true);
  assert.deepEqual(api.calls.slice(before).map(call => call[0]), ['sync'], 'only the failed step runs again');
  assert.equal(api.calls.filter(call => call[0] === 'create').length, 1);
});

test('a repository the account may not create stops before the destination and names the problem', async () => {
  const api = fakeApi({ hubEnsureRepository: async () => { throw Object.assign(Error('no'), { code: 'REPOSITORY_CREATE_DENIED' }); } });
  const result = await runCreateFlow({ api, draft: draft() });
  assert.equal(result.failedStep, 'repository'); assert.equal(errorKey(result.error), 'errDenied');
  assert.equal(api.calls.some(call => call[0] === 'configure' || call[0] === 'sync'), false);
});

test('opening restores into the automatic location, unlocks, then links the repository with the schedule off', async () => {
  const api = fakeApi(); const progress = [];
  const result = await runOpenFlow({ api, draft: { repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw' }, onProgress: value => progress.push(value), pollMs: 1, setTimer: (fn) => { fn(); return 1; }, clearTimer: () => {} });
  assert.equal(result.ok, true);
  assert.equal(api.calls.some(call => call[0] === 'chooseFolder'), false);
  assert.deepEqual(api.calls[0], ['restore', { repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), location: 'automatic' }]);
  const unlock = api.calls.find(call => call[0] === 'unlock')[1];
  assert.ok(unlock.storageDir.startsWith(DATA_ROOT) && unlock.cacheDir.startsWith(DATA_ROOT));
  assert.equal(unlock.driveName, 'Work files'); assert.equal(unlock.driveLetter, 'N:');
  assert.deepEqual(api.calls.at(-1), ['configure', { repository: 'pat/mfe-storage', visibility: 'public', schedule: RESTORED_DRIVE_SCHEDULE }]);
  assert.equal(RESTORED_DRIVE_SCHEDULE.enabled, false);
});

test('the advanced option asks the host to open its folder chooser and nothing else changes', async () => {
  const api = fakeApi();
  await runOpenFlow({ api, draft: { repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw', location: 'choose' } });
  assert.equal(api.calls[0][1].location, 'choose');
  assert.equal(api.calls.some(call => call[0] === 'chooseFolder'), false, 'the renderer never opens a folder dialog itself');
});

test('a failed unlock keeps the restored drive so only the unlock is retried', async () => {
  let unlocks = 0;
  const api = fakeApi({ unlock: async () => { if (++unlocks === 1) throw Error('bad password'); return {}; } });
  const input = { repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw' };
  const first = await runOpenFlow({ api, draft: input });
  assert.equal(first.ok, false); assert.equal(first.failedStep, 'unlock'); assert.ok(first.restored);
  const second = await runOpenFlow({ api, draft: input, resume: first.resume });
  assert.equal(second.ok, true);
  assert.equal(api.calls.filter(call => call[0] === 'restore').length, 1, 'the snapshot is not downloaded twice');
});

test('a link failure keeps the unlocked drive and retries only the link', async () => {
  let configures = 0;
  const api = fakeApi({ configureRegistryStorage: async configuration => { api.calls.push(['configure', configuration]); if (++configures === 1) throw Object.assign(Error('Background task registration is incomplete.'), { code: 'BACKGROUND_INCOMPLETE' }); return {}; } });
  const input = { repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw' };
  const first = await runOpenFlow({ api, draft: input });
  // A correct password was accepted: the drive is unlocked and mounted, and only its Docker Hub link is outstanding.
  assert.equal(first.ok, true); assert.equal(first.linked, false); assert.equal(first.failedStep, undefined); assert.ok(first.restored);
  assert.equal(first.linkError.code, 'BACKGROUND_INCOMPLETE');
  const second = await runOpenFlow({ api, draft: input, resume: first.resume });
  assert.equal(second.ok, true); assert.equal(second.linked, true);
  assert.equal(api.calls.filter(call => call[0] === 'restore').length, 1, 'the snapshot is not downloaded twice');
  assert.equal(api.calls.filter(call => call[0] === 'unlock').length, 1, 'the drive is not unlocked twice');
});

test('a paused restore resumes later without repeating completed steps', async () => {
  let restores = 0;
  const api = fakeApi({ hubRestoreSnapshot: async selection => {
    api.calls.push(['restore', selection]); restores++;
    if (restores === 1) return { state: 'paused', phase: 'downloading', completedFiles: 1, totalFiles: 2, completedBytes: 10, totalBytes: 20, receivedBytes: 10 };
    return { state: 'done', result: { driveId: 'ffffeeeeddddcccc', storageDir: path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'storage'), cacheDir: path.join(DATA_ROOT, 'ffffeeeeddddcccc', 'cache'), vaultId: 'a'.repeat(32), driveName: 'Work files', visibility: 'public' } };
  } });
  const input = { repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw' };
  const first = await runOpenFlow({ api, draft: input, until: 'restore' });
  assert.equal(first.ok, false); assert.equal(first.paused, true); assert.equal(first.progress.phase, 'downloading');
  assert.equal(first.resume.done.size, 0, 'the restore step is not marked complete while paused');
  const second = await runOpenFlow({ api, draft: input, until: 'restore', resume: first.resume });
  assert.equal(second.ok, true); assert.equal(second.restored.driveName, 'Work files');
  assert.equal(api.calls.filter(call => call[0] === 'restore').length, 2);
});

test('a cancelled or failed restore is reported without touching unlock', async () => {
  const cancelled = fakeApi({ hubRestoreSnapshot: async () => ({ state: 'cancelled' }) });
  const result = await runOpenFlow({ api: cancelled, draft: { repository: 'pat/x1', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw' } });
  assert.equal(result.cancelled, true); assert.equal(cancelled.calls.some(call => call[0] === 'unlock'), false);
  const failed = fakeApi({ hubRestoreSnapshot: async () => ({ state: 'failed', error: { code: 'RESTORE_FAILED' } }) });
  const outcome = await runOpenFlow({ api: failed, draft: { repository: 'pat/x1', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw' } });
  assert.equal(outcome.ok, false); assert.equal(errorKey(outcome.error), 'restoreFailed');
});

test('validation names exactly what is missing', () => {
  assert.deepEqual(validateNewDrive(draft()), []);
  assert.deepEqual(validateNewDrive(draft({ repository: '' })), ['validationRepository']);
  assert.deepEqual(validateNewDrive(draft({ repository: 'Pat/Bad' })), ['validationRepositoryName']);
  assert.deepEqual(validateNewDrive(draft({ driveName: 'a/b', driveLetter: '', password: '' })), ['validationName', 'validationLetter', 'validationPassword']);
  assert.deepEqual(validateNewDrive(draft({ confirmPassword: 'other' })), ['validationMatch']);
  assert.deepEqual(validateNewDrive(draft({ credentialMode: 'keyFile', keyFilePath: '' })), ['validationPassword']);
  assert.deepEqual(validateOpenDrive({ repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'x' }), []);
  assert.deepEqual(validateOpenDrive({ repository: '', driveLetter: '', credentialMode: 'password', password: '' }), ['validationRepository', 'validationLetter', 'validationPassword']);
  assert.equal(normalizeDriveName(' Work files '), 'Work files'); assert.equal(normalizeDriveName('x'.repeat(33)), null);
});

const repo = (id, drives = [], extra = {}) => ({ id, namespace: id.split('/')[0], name: id.split('/')[1], visibility: 'public', lastPushed: null, size: null, scan: 'done', error: null, drives, unreadable: 0, ...extra });
const drive = (id, name = null) => ({ id: id.repeat(64).slice(0, 64), shortId: id.repeat(8), name, lastBackup: '2026-11-17T10:00:00.000Z', snapshots: 3, bytes: 1000, devices: 1, revisions: [], latest: null });

test('the repository is proposed from the signed-in account and says when it already holds drives', () => {
  assert.deepEqual(suggestedRepository('pat', []), { repository: 'pat/material-file-encryptor-storage', exists: false, driveCount: 0, visibility: 'public' });
  const known = suggestedRepository('pat', [repo('pat/material-file-encryptor-storage', [drive('a'), drive('b')], { visibility: 'private' })]);
  assert.equal(known.exists, true); assert.equal(known.driveCount, 2); assert.equal(known.visibility, 'private');
});

test('chips, plain search and regex search combine to the visible rows', () => {
  const list = [repo('pat/work', [drive('a', 'Work files')]), repo('pat/old', [], { visibility: 'private' }), repo('acme/shared', [drive('b', 'Photos'), drive('c')]), repo('pat/empty')];
  assert.deepEqual(CHIPS, ['all', 'drives', 'empty', 'public', 'private']);
  assert.deepEqual(chipCounts(list), { all: 4, drives: 2, empty: 2, public: 3, private: 1 });
  assert.equal(chipMatches('drives', list[0]), true);
  const rows = searchRows(list);
  assert.ok(rows.some(row => row.id === 'pat/work' && row.text === 'Work files'), 'drive names are searchable');
  const ids = matcher => matcher(rows).map(row => row.id);
  assert.deepEqual(visibleRepositories(list, 'all', ids(plainMatcher('photos'))).map(item => item.id), ['acme/shared']);
  assert.deepEqual(visibleRepositories(list, 'drives', null).map(item => item.id), ['pat/work', 'acme/shared']);
  assert.deepEqual(visibleRepositories(list, 'private', null).map(item => item.id), ['pat/old']);
  assert.deepEqual(visibleRepositories(list, 'public', ids(regexMatcher('^pat/(work|empty)'))).map(item => item.id), ['pat/work', 'pat/empty']);
  assert.deepEqual(visibleRepositories(list, 'all', ids(regexMatcher('\\bPHOTOS\\b'))).map(item => item.id), ['acme/shared'], 'regex is case-insensitive by default');
  assert.equal(regexMatcher('(unclosed'), null, 'an invalid pattern is reported, not thrown');
  assert.deepEqual(visibleRepositories(list, 'all', []).map(item => item.id), [], 'a search with no matches shows nothing');
  assert.equal(allDrives(list).length, 3);
});

test('problems map to plain messages for signed out, offline and per repository failures', () => {
  assert.equal(catalogProblem({ phase: 'failed', reason: 'SIGN_IN_REQUIRED' }), 'problemSignedOut');
  assert.equal(catalogProblem({ phase: 'failed', reason: 'PROVIDER_UNAVAILABLE' }), 'problemOffline');
  assert.equal(catalogProblem({ phase: 'failed', reason: 'ODD' }), 'problemOther');
  assert.equal(catalogProblem({ phase: 'done' }), null);
  for (const code of ['AUTHENTICATION_REQUIRED', 'PROVIDER_UNAVAILABLE', 'TIMEOUT', 'UNREADABLE_SNAPSHOTS', 'ODD']) assert.ok(HUB_DRIVE_COPY[repositoryProblemKey({ code })]);
  assert.equal(repositoryProblemKey(null), null);
});

test('every message key used by the model exists in English and Cantonese', () => {
  for (const key of ['validationName', 'validationLetter', 'validationPassword', 'validationMatch', 'validationRepository', 'validationRepositoryName', 'errSignIn', 'errDenied', 'errPrivate', 'errProvider', 'errBusy', 'errGeneric', 'restoreFailed', 'restoreNotFound', 'problemSignedOut', 'problemOffline', 'problemOther']) {
    assert.ok(Array.isArray(HUB_DRIVE_COPY[key]) && HUB_DRIVE_COPY[key].length === 2 && HUB_DRIVE_COPY[key].every(text => text && typeof text === 'string'), key);
  }
  for (const [key, [en, yue]] of Object.entries(HUB_DRIVE_COPY)) { assert.ok(en && yue, key); assert.ok([...en.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join() === [...yue.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(), `placeholders match in ${key}`); }
});

const WRAP = message => Error(`Error invoking remote method 'vault:request': Error: ${message}`);
test('only a wrong password or key file is reported as one', () => {
  assert.equal(unlockFailure(WRAP('Unlock failed. Check your password or key file.')).key, 'unlockWrong');
  assert.equal(unlockFailure(WRAP('This vault requires a different credential type.')).key, 'unlockWrong');
  const others = { 'That drive letter is already in use.': 'unlockLetter', 'WinFsp could not reserve the selected drive letter.': 'unlockLetter', 'That drive letter is reserved by another vault session.': 'unlockLetter',
    'WinFsp could not mount the encrypted drive. Check the driver installation and drive letter.': 'unlockDriver', 'The mounted drive is available on Windows.': 'unlockDriver',
    'Lock the current vault before opening another.': 'unlockOtherOpen', 'Wait for the current drive operation to finish.': 'unlockBusy', 'Previous synchronization is stopping. Wait before opening another vault.': 'unlockBusy',
    'Some encrypted data could not be verified. It may be damaged or incomplete.': 'unlockDamaged', 'The encrypted vault or saved unlock data is invalid or damaged.': 'unlockDamaged',
    'Access was denied. Check folder and file permissions.': 'unlockFolder', 'Something else entirely.': 'unlockOther' };
  for (const [message, key] of Object.entries(others)) {
    const found = unlockFailure(WRAP(message)); assert.equal(found.key, key, message);
    assert.doesNotMatch(HUB_DRIVE_COPY[key][0], /check the password|wrong password/i);
  }
  assert.equal(unlockFailure(WRAP('Something else entirely.')).reason, 'Something else entirely.');
});

test('a restored drive opens beside a drive that is already open', async () => {
  const added = [];
  const api = fakeApi({ status: async () => ({ locked: false, mounted: true, storageDir: 'D:\\other' }), addSession: async () => { added.push('session'); return {}; } });
  const input = { repository: 'pat/mfe-storage', digest: 'sha256:' + 'c'.repeat(64), driveLetter: 'N:', credentialMode: 'password', password: 'pw' };
  assert.equal((await runOpenFlow({ api, draft: input })).ok, true); assert.equal(added.length, 1);
  const locked = []; const free = fakeApi({ status: async () => ({ locked: true, mounted: false, storageDir: 'D:\\other' }), addSession: async () => locked.push(1) });
  await runOpenFlow({ api: free, draft: input }); assert.equal(locked.length, 0, 'a locked place is used as it is');
});

test('the main process mounts an already unlocked drive instead of refusing it, and tuning never stops the mount', async () => {
  const main = (await import('node:fs')).readFileSync(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const block = main.slice(main.indexOf("method === 'createVault' || method === 'unlockVault' || method === 'upgradeVault') {"));
  assert.match(block.slice(0, 2600), /if \(!alreadyOpen\) await backend\(/);
  assert.match(block.slice(0, 2600), /try \{ await step\(\); \} catch/);
  assert.ok(block.indexOf('catch (error) { console.warn') < block.indexOf("backend('mount'"));
});
