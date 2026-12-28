import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import path from 'node:path';
import { VaultSessions } from '../src/main/vault-sessions.js';
import { validateRequest } from '../src/main/validation.js';
const locked = () => ({ locked: true, mounted: false, operations: [], availableDriveLetters: ['N:'] });
const location = value => `C:\\VaultTest\\${value}`;
function fixture() {
  const calls = [];
  const sessions = new VaultSessions({ initialState: locked(), initialPreferences: { cacheDir: 'primary', storageDir: 'original', startup: true, autoUnlock: true }, cacheRoot: id => location(id) });
  sessions.client = { request: async (method, params) => {
    calls.push({ method, params });
    if (method === 'createSession') return { sessionId: 'second', status: locked() };
    if (method === 'statusSummary') return locked();
    if (method === 'operations') return [{ operationId: 'same-local-id', state: 'running' }];
    return { locked: true };
  } };
  return { sessions, calls };
}
test('new vault has independent defaults and routes every operation to its identity', async () => {
  const { sessions, calls } = fixture();
  await sessions.add(sessions.selected.preferences);
  assert.equal(sessions.selectedId, 'second');
  assert.equal(sessions.selected.preferences.cacheDir, location('second'));
  assert.equal(sessions.selected.preferences.storageDir, undefined);
  assert.equal(sessions.selected.preferences.autoUnlock, false);
  assert.equal(sessions.selected.preferences.driveLetter, 'N:');
  await sessions.request('startImport', { paths: ['file'] });
  assert.deepEqual(calls.at(-1), { method: 'startImport', params: { paths: ['file'], sessionId: 'second' } });
  sessions.select('main');
  assert.equal(sessions.selected.preferences.storageDir, 'original');
  assert.equal(sessions.selected.preferences.cacheDir, 'primary');
});
test('pending foreground calls and stale UI identities cannot switch or mutate another vault', async () => {
  const { sessions } = fixture();
  let finish;
  const running = sessions.run(() => new Promise(resolve => { finish = resolve; }), 'main');
  await assert.rejects(sessions.change(async () => {}), /current action/);
  finish(); await running;
  await sessions.change(() => sessions.add(sessions.selected.preferences));
  let executed = false;
  await assert.rejects(sessions.run(() => { executed = true; }, 'main'), /selected vault changed/);
  assert.equal(executed, false);
  await assert.rejects(sessions.change(async () => sessions.run(() => {})), /selection/);
  assert.equal(sessions.switching, false);
});
test('background status and operations remain independently identified', async () => {
  const { sessions } = fixture();
  await sessions.add({});
  assert.equal(sessions.accept('main', { ...locked(), locked: false, mounted: true }), false);
  assert.equal(sessions.selected.state.locked, true);
  assert.equal(sessions.inventory().find(row => row.sessionId === 'main').mounted, true);
  assert.deepEqual((await sessions.operations()).map(row => row.sessionId), ['main', 'second']);
  assert.equal(sessions.safelyLocked, false);
});
test('shutdown attempts all sessions even if one fails and never reports them all locked', async () => {
  const { sessions } = fixture(); await sessions.add({});
  sessions.accept('main', { ...locked(), locked: false, mounted: true });
  const attempted = [];
  sessions.client.request = async (method, { sessionId }) => {
    if (method === 'lock') { attempted.push(sessionId); if (sessionId === 'main') throw Error('busy'); }
    return locked();
  };
  await assert.rejects(sessions.each('lock'), /busy/);
  assert.deepEqual(attempted.sort(), ['main', 'second']);
  assert.equal(sessions.safelyLocked, false);
});
test('the first drive is forgotten, not deleted, and its session stays', async () => {
  const { sessions } = fixture(); const row = sessions.rows.get('main'), calls = [];
  row.preferences = { ...row.preferences, storageDir: 'D:/drive/storage', cacheDir: 'D:/drive/cache', driveName: 'cook', autoUnlock: true };
  sessions.client.request = async (method, params) => { calls.push([method, params.sessionId]); return {}; };
  await sessions.remove('main');
  assert.deepEqual(calls, [['forgetSavedCredential', 'main'], ['forgetDrive', 'main']]);
  assert.equal(sessions.rows.has('main'), true);
  assert.equal(sessions.rows.get('main').preferences.storageDir, undefined);
  assert.equal(sessions.rows.get('main').preferences.autoUnlock, false);
});
test('removal locks an unlocked drive first and forgets a drive whose helper stopped', async () => {
  const { sessions } = fixture(); await sessions.add({});
  const calls = []; let next = 2;
  sessions.client = { request: async method => { calls.push(method); if (method === 'createSession') return { sessionId: 'drive-' + next++, status: locked() }; if (method === 'statusSummary') return locked(); return {}; } };
  sessions.accept('second', { ...locked(), locked: false, mounted: true });
  await sessions.remove('second');
  assert.deepEqual(calls.slice(0, 2), ['lock', 'statusSummary'], 'an unlocked drive is locked before it is removed');
  assert.equal(sessions.rows.has('second'), false);
  await sessions.add({}); const [lostId] = [...sessions.rows.keys()].filter(id => id !== 'main');
  sessions.failAll(); calls.length = 0;
  await sessions.remove(lostId);
  assert.ok(!calls.includes('lock') && !calls.includes('removeSession'), 'a lost session is forgotten without asking the helper about it');
  assert.equal(sessions.rows.has(lostId), false); assert.equal(sessions.selectedId, 'main');
});
test('after the helper restarts, every drive gets a fresh session and can be unlocked again', async () => {
  const { sessions } = fixture(); await sessions.add({}); sessions.select('second');
  let next = 2; const original = sessions.client.request;
  sessions.client = { request: async (method, params) => method === 'createSession' ? { sessionId: 'drive-' + next++, status: locked() } : original(method, params) };
  const preferences = sessions.rows.get('second').preferences;
  sessions.failAll();
  assert.equal(sessions.stale, true);
  assert.equal(await sessions.reattach(), true);
  assert.equal(sessions.stale, false);
  assert.equal(sessions.rows.has('second'), false, 'the lost session id is gone');
  const [fresh] = [...sessions.rows.keys()].filter(id => id !== 'main');
  assert.equal(sessions.selectedId, fresh, 'the selection follows the drive');
  assert.equal(sessions.rows.get(fresh).preferences, preferences, 'the saved storage and cache choices are kept');
  assert.ok(sessions.inventory().every(row => !row.recoveryRequired));
});
test('helper failure marks every session uncertain without pretending keys were released', async () => {
  const { sessions } = fixture(); await sessions.add({}); sessions.failAll();
  assert.equal(sessions.safelyLocked, false);
  assert.ok(sessions.inventory().every(row => row.recoveryRequired));
});
test('global services never inherit a selected vault identity', async () => {
  const { sessions, calls } = fixture(); await sessions.add({});
  await sessions.request('server.status', {});
  assert.deepEqual(calls.at(-1).params, {});
});
test('session bridge admits only bounded native identities', () => {
  for (const value of ['', '../vault', 'x'.repeat(65), null, 4])
    assert.throws(() => validateRequest('selectSession', { sessionId: value }));
  assert.deepEqual(validateRequest('selectSession', { sessionId: 'main' }), { sessionId: 'main' });
  assert.throws(() => validateRequest('addSession', { sessionId: 'invented' }));
});
test('saved secondary sessions restore locked with the original cache and no access to vault paths', async () => {
  const { sessions, calls } = fixture();
  const primary = sessions.selected;
  sessions.cacheRoot = () => { throw Error('Restoring must not generate another cache location.'); };
  sessions.setSavedSessions([{ storageDir: location('saved-source'), cacheDir: location('old-native-id'), driveName: 'Archive', driveLetter: 'Q:', transport: 'privateGit', remoteRepository: 'owner/archive', autoUnlock: true, password: 'never-kept', keyFilePath: 'never-kept' }]);
  await sessions.restore(primary.preferences);
  assert.equal(sessions.selectedId, 'main');
  assert.equal(sessions.selected, primary);
  assert.deepEqual(calls, [{ method: 'createSession', params: undefined }]);
  const row = sessions.rows.get('second');
  assert.equal(row.state.locked, true);
  assert.equal(row.state.mounted, false);
  assert.equal(row.preferences.cacheDir, location('old-native-id'));
  assert.equal(row.preferences.storageDir, location('saved-source'));
  assert.equal(row.preferences.autoUnlock, false);
  assert.equal(row.preferences.transport, 'privateGit');
  assert.equal(row.preferences.remoteRepository, 'owner/archive');
  assert.equal(row.preferences.password, undefined);
  assert.equal(row.preferences.keyFilePath, undefined);
  sessions.accept('second', { ...locked(), driveLetter: 'M:', driveName: 'Material Files', storageDir: null, cacheDir: null });
  const summary = sessions.inventory().find(row => row.sessionId === 'second');
  assert.equal(summary.storageDir, location('saved-source'));
  assert.equal(summary.cacheDir, location('old-native-id'));
  assert.equal(summary.driveName, 'Archive');
  assert.equal(summary.driveLetter, 'Q:');
  sessions.select('second');
  assert.equal(sessions.selected.preferences.cacheDir, location('old-native-id'));
});
test('partial restoration preserves failed descriptors across subsequent saves and session removal', async () => {
  const { sessions } = fixture();
  const first = { storageDir: location('first-source'), cacheDir: location('first-cache') };
  const second = { storageDir: location('second-source'), cacheDir: location('second-cache') };
  sessions.setSavedSessions([first, second]);
  let attempt = 0;
  sessions.client.request = async method => {
    if (method === 'createSession') {
      if (++attempt === 1) throw Error('helper unavailable');
      return { sessionId: 'restored', status: locked() };
    }
    return {};
  };
  await assert.rejects(sessions.restore({}), /1 secondary.*preserved/);
  assert.equal(sessions.selectedId, 'main');
  assert.deepEqual(new Set(sessions.savedSessions().map(row => row.cacheDir)), new Set([location('first-cache'), location('second-cache')]));
  await sessions.remove('restored');
  assert.deepEqual(sessions.savedSessions(), [{ autoUnlock: false, ...first }]);
});
test('staged descriptors survive missing native support and new defaults cannot inherit credentials', async () => {
  const { sessions } = fixture();
  sessions.setSavedSessions([{ cacheDir: location('preserved-cache') }]);
  sessions.client = null;
  await assert.rejects(sessions.restore({}), /preserved/);
  assert.deepEqual(sessions.savedSessions(), [{ autoUnlock: false, cacheDir: location('preserved-cache') }]);
  assert.throws(() => sessions.setSavedSessions([]), /already/);
  const next = fixture().sessions;
  await next.add({ password: 'secret', keyFilePath: 'secret', keys: ['secret'], credentials: 'secret' });
  assert.ok(!JSON.stringify(next.savedSessions()).includes('secret'));
});
test('invalid saved settings are rejected before allocating any native session', async () => {
  const { sessions, calls } = fixture();
  assert.throws(() => sessions.setSavedSessions([{ storageDir: 'lost-cache' }]));
  await assert.rejects(sessions.add({}, { storageDir: 'lost-cache' }));
  assert.deepEqual(calls, []);
  assert.equal(sessions.selectedId, 'main');
});
test('restoration refuses an unlocked or mounted native response without discarding recovery locations', async () => {
  for (const status of [{ ...locked(), locked: false }, { ...locked(), mounted: true }]) {
    const { sessions } = fixture();
    sessions.setSavedSessions([{ cacheDir: location('preserved-cache') }]);
    sessions.client.request = async () => ({ sessionId: 'invalid-state', status });
    await assert.rejects(sessions.restore({}), /preserved/);
    assert.equal(sessions.rows.size, 1);
    assert.equal(sessions.selectedId, 'main');
    assert.deepEqual(sessions.savedSessions(), [{ autoUnlock: false, cacheDir: location('preserved-cache') }]);
  }
});
test('pending recovery descriptors count toward the secondary session limit', async () => {
  const { sessions, calls } = fixture();
  sessions.setSavedSessions(Array.from({ length: 23 }, (_, index) => ({ cacheDir: location(`saved-${index}`) })));
  await assert.rejects(sessions.add({}), /awaiting recovery/);
  assert.deepEqual(calls, []);
  assert.equal(sessions.savedSessions().length, 23);
});

test('create requests from an open drive allocate one separate session and keep native routing on retry', async () => {
  const { sessions, calls } = fixture();
  const original = { ...locked(), locked: false, mounted: true, storageDir: location('original') };
  sessions.accept('main', original);
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const route = source.slice(source.indexOf('async function request('), source.indexOf('async function dispatchRequest('));
  let rejectCreate = true;
  const request = vm.runInNewContext(`let state = original, preferences = vaultSessions.selected.preferences; ${route}\nrequest`, {
    original, vaultSessions: sessions, path: path.win32, validateRequest,
    splitStorage: { pending: false }, registrySync: { pending: false },
    helper: {}, quitPending: false, shuttingDown: false, updateInstallLease: false, operation: null,
    browserHandoff: null, features: null, localAdapter: null, pairingCodes: new Set(),
    selectedImports: new Set(), selectedExports: new Set(), selectedExportFolders: new Set(),
    savePreferences: async () => {}, publish: () => {},
    snapshot: () => ({ sessionId: sessions.selectedId }),
    dispatchRequest: async (_method, params) => {
      await sessions.request('create', params);
      if (rejectCreate) throw Error('Drive letter in use');
    },
  });
  const params = { storageDir: location('new'), cacheDir: location('cache'), driveLetter: 'N:', password: 'test password', partSizeBytes: 1024 };
  await assert.rejects(request('createVault', params, {}, 'stale'), /selected vault changed/);
  assert.deepEqual(calls, []);
  await assert.rejects(request('createVault', params, {}, 'main'), /Drive letter in use/);
  rejectCreate = false;
  await request('createVault', { ...params, driveLetter: 'P:' }, {}, 'second');
  assert.deepEqual(calls.map(({ method, params }) => [method, params?.sessionId]), [
    ['createSession', undefined], ['create', 'second'], ['create', 'second'],
  ]);
  assert.equal(sessions.rows.get('main').state, original);
});

test('an interrupted previous session does not mark the next start recovery required', async () => {
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /interruptedSession/);
  assert.doesNotMatch(source, /Recovery starts locked/);
  assert.match(source, /preferences\.autoUnlock && preferences\.storageDir/);
});
