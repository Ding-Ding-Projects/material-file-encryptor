import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { guardLiveRegistryProvider, registryVerificationDestination } from '../src/main/registry-verification.js';
import { HUB_DRIVE_METHODS } from '../src/main/hub-drive-requests.js';
import { SHARE_METHODS } from '../src/main/share/ipc.js';
import { AUTO_BACKUP_METHODS } from '../src/main/auto-backup/ipc.js';
import { HOSTING_METHODS } from '../src/main/file-hosting/ipc.js';
test('normal profiles cannot select a test registry', () => {
  assert.equal(registryVerificationDestination({ argv: [], verificationMode: false }), null);
  const argv = ['--registry-test-endpoint=http://127.0.0.1:15221'];
  assert.throws(() => registryVerificationDestination({ argv, verificationMode: false, profile: os.tmpdir() }));
  assert.throws(() => registryVerificationDestination({ argv, verificationMode: true, profile: 'relative' }));
});
test('explicit isolated verification admits loopback only without registry credentials', () => {
  const options = { verificationMode: true, profile: path.join(os.tmpdir(), 'registry-verification') };
  assert.deepEqual(registryVerificationDestination({ ...options, argv: ['--registry-test-endpoint=http://127.0.0.1:15221'] }), { endpoint: 'http://127.0.0.1:15221', testOnly: true });
  for (const endpoint of ['http://192.168.1.1', 'https://registry-1.docker.io', 'http://127.0.0.1/path', 'http://user:pass@127.0.0.1'])
    assert.throws(() => registryVerificationDestination({ ...options, argv: [`--registry-test-endpoint=${endpoint}`] }));
  assert.throws(() => registryVerificationDestination({ ...options, argv: ['--registry-test-endpoint=http://127.0.0.1', '--registry-test-endpoint=http://localhost'] }));
});

test('verification never dispatches real registry account, drive, backup, sharing, or hosting methods', async () => {
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const backupStart = source.indexOf("  if (['backupAllPlan'"), backupEnd = source.indexOf("  if (['registryLoginStatus'", backupStart);
  const loginStart = source.indexOf("  if (['registryLoginStatus'"), loginEnd = source.indexOf('  if (APPEARANCE_METHODS', loginStart);
  const hostingStart = source.indexOf('  if (HOSTING_METHODS.has(method))'), hostingEnd = source.indexOf('  if (SHARE_METHODS.has(method))', hostingStart);
  const shareStart = source.indexOf('  if (SHARE_METHODS.has(method))'), shareEnd = source.indexOf('  if (HUB_DRIVE_METHODS.has(method))', shareStart);
  const hubStart = source.indexOf('  if (HUB_DRIVE_METHODS.has(method))'), hubEnd = source.indexOf('  if (REGISTRY_METHODS.has(method))', hubStart);
  const autoStart = source.indexOf('  if (AUTO_BACKUP_METHODS.has(method))'), autoEnd = source.indexOf('  if (DATA_FOLDER_METHODS.has(method))', autoStart);
  assert.ok(backupStart >= 0 && backupEnd > backupStart && loginStart >= 0 && loginEnd > loginStart && hostingStart >= 0 && hostingEnd > hostingStart && shareStart >= 0 && shareEnd > shareStart && hubStart >= 0 && hubEnd > hubStart && autoStart >= 0 && autoEnd > autoStart);
  const calls = [], methods = ['registryLoginStatus', 'recheckRegistryLogin', 'startRegistryLogin', 'cancelRegistryLogin', 'openRegistryLoginPage'];
  const registryLogin = Object.fromEntries(['status', 'recheck', 'start', 'cancel', 'openPage'].map(name => [name, async () => { calls.push(name); return {}; }]));
  const registryBackupAll = { status: async () => { calls.push('backup'); return {}; } };
  function make(verificationMode, testMode, registryTestDestination) {
    return vm.runInNewContext(`async function dispatch(method,params={}) { ${source.slice(backupStart, backupEnd)} ${source.slice(loginStart, loginEnd)} ${source.slice(hostingStart, hostingEnd)} ${source.slice(shareStart, shareEnd)} ${source.slice(hubStart, hubEnd)} ${source.slice(autoStart, autoEnd)} } dispatch`, {
      registryLogin, registryBackupAll, HUB_DRIVE_METHODS, SHARE_METHODS, AUTO_BACKUP_METHODS, HOSTING_METHODS,
      hubDrive: async () => { calls.push('drive'); return {}; }, dispatchShare: async () => { calls.push('share'); return {}; },
      dispatchAutoBackup: async () => { calls.push('auto'); return {}; }, dispatchHosting: async () => { calls.push('hosting'); return {}; }, hostingService: {}, shareService: {}, autoBackup: {}, registrySync: {}, helper: {},
      verificationMode, testMode, registryTestDestination, quitPending: false, shuttingDown: false, updateInstallLease: false,
    });
  }
  const loopback = { endpoint: 'http://127.0.0.1:15221', testOnly: true };
  for (const dispatch of [make(true, false, loopback), make(false, true, loopback), make(true, false, null)]) {
    for (const method of [...methods, ...HUB_DRIVE_METHODS, ...SHARE_METHODS, ...AUTO_BACKUP_METHODS, ...HOSTING_METHODS, 'backupAllPlan', 'backupAllStart', 'backupAllStatus', 'backupAllCancel'])
      await assert.rejects(dispatch(method), /not available in verification runs/);
  }
  assert.deepEqual(calls, [], 'verification must not reach a real-provider handler');
  const normal = make(false, false, null);
  for (const method of methods) await normal(method);
  await normal('hubCatalogStart');
  await normal('backupAllStatus'); await normal('shareStatus'); await normal('autoBackupStatus'); await normal('hostingStatus');
  assert.deepEqual(calls, ['status', 'recheck', 'start', 'cancel', 'openPage', 'drive', 'backup', 'share', 'auto', 'hosting']);
});

test('verification guards every live-provider method, including methods added later', async () => {
  const calls = [], provider = { inspect: async () => { calls.push('inspect'); }, remove: async () => { calls.push('remove'); }, future: () => { calls.push('future'); } };
  const guarded = guardLiveRegistryProvider(provider, true);
  for (const name of Object.keys(provider)) await assert.rejects(guarded[name](), /not available in verification runs/);
  assert.deepEqual(calls, []);
  assert.equal(guardLiveRegistryProvider(provider, false), provider);
  await guardLiveRegistryProvider(provider, false).inspect();
  assert.deepEqual(calls, ['inspect']);
  assert.throws(() => guardLiveRegistryProvider({ nested: {} }, true).nested, /not available in verification runs/);
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const declaration = source.match(/^const registryDocker = .*;$/m)?.[0];
  assert.ok(declaration, 'the main process must construct the provider through the guard');
  const fromMain = vm.runInNewContext(`${declaration}\nregistryDocker`, {
    guardLiveRegistryProvider, createDockerImageTransport: () => provider, verificationMode: true, testMode: false,
  });
  await assert.rejects(fromMain.remove(), /not available in verification runs/);
  assert.deepEqual(calls, ['inspect']);
});

test('loopback registry synchronization receives no live-provider callbacks', async () => {
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const start = source.indexOf('const registrySync = createRegistrySyncService('), end = source.indexOf('\nasync function chooseRestoreParent()', start);
  assert.ok(start >= 0 && end > start);
  let dateFactoryCalls = 0;
  function options(registryTestDestination) {
    return vm.runInNewContext(`${source.slice(start, end)}\nregistrySync`, {
      createRegistrySyncService: value => value, registryRoot: 'fixture', hubCatalog: {}, driveAppearance: {}, autoBackupSettings: {},
      safeStorage: {}, safeStorageProtection: () => ({ available: () => true }),
      registryTestDestination, vaultSessions: { rows: new Map(), request() {} }, registryDocker: {},
      createTagDates: () => { dateFactoryCalls++; return () => {}; }, chooseRestoreParent() {}, createRegistryBackground: () => () => {},
      process: { execPath: 'fixture' }, app: { isPackaged: false }, verificationMode: Boolean(registryTestDestination), fixedManifestDirectory: () => null,
    });
  }
  const isolated = options({ endpoint: 'http://127.0.0.1:15221', testOnly: true });
  assert.equal(isolated.uploadProtection, null);
  for (const key of ['authorize', 'authorizeDelete', 'deleteTag', 'tagDates']) assert.equal(isolated[key], null, key);
  assert.equal(dateFactoryCalls, 0);
  const normal = options(null);
  assert.equal(normal.uploadProtection.available(), true);
  for (const key of ['authorize', 'authorizeDelete', 'deleteTag', 'tagDates']) assert.equal(typeof normal[key], 'function', key);
  assert.equal(dateFactoryCalls, 1);
});

test('automatic backup timer does not run against real services in verification mode', async () => {
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const start = source.indexOf('async function runAutoBackupDue()'), end = source.indexOf('\n/**', start);
  assert.ok(start >= 0 && end > start);
  let ticks = 0;
  const run = (verificationMode, testMode) => vm.runInNewContext(`${source.slice(start, end)}\nrunAutoBackupDue`, {
    helper: {}, verificationMode, testMode, shuttingDown: false, quitPending: false, updateInstallLease: false,
    registrySync: { pending: false }, vaultSessions: { rows: new Map() }, autoBackup: { tick: async () => { ticks++; } },
  });
  await run(true, false)(); await run(false, true)(); assert.equal(ticks, 0);
  await run(false, false)(); assert.equal(ticks, 1);
});
