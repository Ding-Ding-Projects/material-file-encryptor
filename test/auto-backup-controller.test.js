import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createAutoBackup, RETRY_MINUTES } from '../src/main/auto-backup/controller.js';
import { createAutoBackupSettings, validateAutoBackupPatch, DEFAULT_AUTO_BACKUP } from '../src/main/auto-backup/settings.js';

async function harness(t, { signedIn = true, failures = 0, acknowledged = true, drives = [{ sessionId: 'a', name: 'Work', storageDir: 'C:\\s\\a', transport: 'folder' }, { sessionId: 'b', name: 'Photos', storageDir: 'C:\\s\\b', transport: 'folder' }] } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auto-backup-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  let clock = Date.parse('2026-11-17T10:00:00Z'), online = true, failLeft = failures;
  const rows = {}, calls = { sync: [], ensure: [], configure: [] }, hooks = {}, paused = new Set();
  const sync = {
    pending: false,
    async status(id) { const row = rows[id]; const isPaused = paused.has(id); return { configured: Boolean(row), configuration: row ? { repository: row.repository, visibility: row.visibility, schedule: row.schedule } : null, lastResult: row?.lastResult ?? null, state: isPaused ? 'paused' : 'idle', paused: isPaused ? { at: clock } : null, progress: isPaused ? { step: 'uploading' } : null, snapshotCount: row?.count ?? null, tagCount: null, lastPrune: null, deviceId: null }; },
    async configure(id, value) { calls.configure.push([id, value.repository, value.schedule.enabled]); rows[id] = { ...rows[id], ...value }; },
    async sync(id) { calls.sync.push(id); await hooks.duringSync?.(); if (failLeft > 0) { failLeft--; throw Error('Registry synchronization is incomplete.'); } rows[id].lastResult = { verifiedAt: new Date(clock).toISOString() }; rows[id].count = (rows[id].count ?? 0) + 1; return { verified: true }; },
    async pause(id) { if (!paused.has(id)) { paused.add(id); return { pausing: true }; } return { pausing: false }; },
    async resume(id) { if (!paused.has(id)) return { resumed: false }; paused.delete(id); return { resumed: true, result: await sync.sync(id) }; },
  };
  const docker = { inspectRegistrySignIn: async () => signedIn ? { state: 'signed-in', account: 'Someone' } : { state: 'missing' }, ensurePublicRepository: async repository => { calls.ensure.push(repository); } };
  const settings = createAutoBackupSettings({ file: path.join(dir, 'auto-backup.json') });
  if (acknowledged) await settings.update({ noticeAcknowledged: true });
  const auto = createAutoBackup({ sync, docker, drives: () => drives, settings, online: () => online, now: () => clock });
  return { auto, sync, calls, rows, paused, settings, hooks, docker, drives, now: () => clock, advance: ms => { clock += ms; }, setOnline: value => { online = value; }, dir };
}

test('cancelling preserves pending edits without an error or an immediate automatic retry', async t => {
  const h = await harness(t), id = h.drives[0].sessionId;
  await h.auto.noteChange(id);
  h.advance(600000);
  h.hooks.duringSync = async () => {
    await h.auto.noteChange(id);
    h.advance(130000);
    throw Object.assign(Error('Cancelled'), { code: 'BACKUP_CANCELLED' });
  };
  const status = await h.auto.backUpNow(id);
  assert.equal(status.cancelled, true);
  assert.equal(status.drives[0].lastError, null);
  assert.equal(status.drives[0].dirty, true);
  assert.equal(status.drives[0].retryAt, null);
  await h.auto.noteLock(id);
  await h.auto.flush(h.now() + 5000);
  await h.auto.tick();
  assert.equal(h.calls.sync.filter(value => value === id).length, 1);
});

test('closed backup requires consent, sign-in and verified registration before saving', async t => {
  const h = await harness(t, { acknowledged: false });
  const registered = [];
  h.sync.setAutoBackground = async enabled => {
    registered.push(enabled);
    if (enabled) throw Error('Background task registration is incomplete.');
  };
  await assert.rejects(h.auto.update({ whileClosed: true }), /notice/);
  await h.auto.update({ noticeAcknowledged: true });
  const inspect = h.docker.inspectRegistrySignIn;
  h.docker.inspectRegistrySignIn = async () => ({ state: 'missing' });
  await assert.rejects(h.auto.update({ whileClosed: true }), /Sign in/);
  h.docker.inspectRegistrySignIn = inspect;
  await assert.rejects(h.auto.update({ whileClosed: true }), /registration is incomplete/);
  assert.deepEqual(registered, [true]);
  assert.equal((await h.settings.get()).settings.whileClosed, false);
  const reread = createAutoBackupSettings({ file: path.join(h.dir, 'auto-backup.json') });
  assert.equal((await reread.get()).settings.whileClosed, false);
});

test('a failed settings write restores task demand and keeps the switch off', async t => {
  const h = await harness(t);
  const calls = [];
  h.sync.setAutoBackground = async value => calls.push(value);
  h.settings.update = async () => { throw Error('Saved settings unavailable.'); };
  await assert.rejects(h.auto.update({ whileClosed: true }), /Saved settings unavailable/);
  assert.deepEqual(calls, [true, false]);
  assert.equal((await h.settings.get()).settings.whileClosed, false);
});

test('a task tick waits for the drive to go quiet even when an interval is overdue', async t => {
  const h = await harness(t);
  h.sync.setAutoBackground = async active => { h.sync.background = { active, error: null }; };
  await h.auto.update({ whileClosed: true });
  await h.auto.setDrive('b', false);
  await h.auto.noteChange('a');
  await h.auto.tick({ background: true });
  assert.deepEqual(h.calls.sync, []);
  h.advance(60000);
  await h.auto.tick({ background: true });
  assert.deepEqual(h.calls.sync, ['a']);
});

test('closed task checks the persisted interval, account, pause and stable drive switch', async t => {
  const h = await harness(t);
  h.sync.setAutoBackground = async active => { h.sync.background = { active, error: null }; };
  h.sync.initialize = async ({ automatic }) => h.sync.setAutoBackground(automatic);
  const restart = async () => {
    const settings = createAutoBackupSettings({ file: path.join(h.dir, 'auto-backup.json') });
    const auto = createAutoBackup({ sync: h.sync, docker: h.docker, settings, drives: () => h.drives, now: h.now });
    await auto.initialize();
    return auto;
  };
  const background = { background: true };
  await h.auto.tick(background);
  assert.deepEqual(h.calls.sync, []);
  await h.auto.setDrive('b', false);
  await h.auto.update({ whileClosed: true });
  h.drives[1].sessionId = 'restored';
  await (await restart()).tick(background);
  assert.deepEqual(h.calls.sync, ['a']);
  h.advance(5 * 60000);
  await (await restart()).tick(background);
  assert.deepEqual(h.calls.sync, ['a']);
  h.advance(55 * 60000);
  const auto = await restart();
  await auto.pause('a');
  await auto.tick(background);
  h.paused.delete('a');
  const inspect = h.docker.inspectRegistrySignIn;
  h.docker.inspectRegistrySignIn = async () => ({ state: 'signed-in', account: 'Other' });
  await auto.tick(background);
  h.docker.inspectRegistrySignIn = inspect;
  assert.deepEqual(h.calls.sync, ['a']);
  await auto.tick(background);
  assert.deepEqual(h.calls.sync, ['a', 'a']);
  await auto.update({ enabled: false });
  assert.equal((await auto.status()).background.active, false);
  await auto.update({ enabled: true });
  assert.equal((await auto.status()).background.active, true);
  await auto.update({ whileClosed: false });
  assert.equal((await auto.status()).background.active, false);
});

test('settings default to automatic backup on, 1 minute idle, hourly check, back up on lock, and closed-app backup off', async t => {
  assert.equal(DEFAULT_AUTO_BACKUP.enabled, true); assert.equal(DEFAULT_AUTO_BACKUP.idleDelaySeconds, 60); assert.equal(DEFAULT_AUTO_BACKUP.intervalMinutes, 60);
  assert.equal(DEFAULT_AUTO_BACKUP.onLock, true); assert.equal(DEFAULT_AUTO_BACKUP.whileClosed, false); assert.equal(DEFAULT_AUTO_BACKUP.repositoryLayout, 'shared');
  for (const bad of [{}, { enabled: 'yes' }, { idleDelaySeconds: 7 }, { intervalMinutes: 1 }, { repositoryLayout: 'other' }, { retention: { keepLatest: 0, keepDaily: 0, keepWeekly: 0 } }, { unknown: true }])
    assert.throws(() => validateAutoBackupPatch(bad));
  const h = await harness(t, { acknowledged: false });
  const saved = await h.settings.setDrive('b', false);
  assert.equal(saved.drives.b.enabled, false);
  const reread = createAutoBackupSettings({ file: path.join(h.dir, 'auto-backup.json') });
  assert.equal(await reread.driveEnabled('b'), false); assert.equal(await reread.driveEnabled('a'), true);
});

test('nothing is uploaded before sign-in and before the public notice is acknowledged', async t => {
  const out = await harness(t, { signedIn: false });
  await out.auto.tick(); assert.deepEqual(out.calls.sync, []);
  const quiet = await harness(t, { acknowledged: false });
  await quiet.auto.tick(); assert.deepEqual(quiet.calls.sync, []);
  await assert.rejects(quiet.auto.backUpNow('a'), /public repository notice/);
  assert.equal((await quiet.auto.status()).noticeRequired, true);
});

test('a new drive goes to the shared repository, created public, with its own schedule left off', async t => {
  const h = await harness(t);
  await h.auto.tick();
  assert.deepEqual(h.calls.ensure, ['someone/material-file-encryptor-storage']);
  assert.deepEqual(h.calls.configure, [['a', 'someone/material-file-encryptor-storage', false]]);
  assert.deepEqual(h.calls.sync, ['a'], 'one drive per check');
  await h.auto.tick(); assert.deepEqual(h.calls.sync, ['a', 'b']);
  await h.auto.tick(); assert.deepEqual(h.calls.sync, ['a', 'b'], 'nothing is due until the next periodic check');
  h.advance(60 * 60000); await h.auto.tick(); assert.deepEqual(h.calls.sync, ['a', 'b', 'a']);
});

test('one repository per drive is used when the layout asks for it', async t => {
  const h = await harness(t);
  await h.settings.update({ repositoryLayout: 'per-drive' });
  await h.auto.tick();
  assert.deepEqual(h.calls.ensure, ['someone/mfe-work']);
});

test('a change backs up after the idle delay, and a lock with pending changes backs up at once', async t => {
  const h = await harness(t);
  await h.auto.tick(); await h.auto.tick(); h.calls.sync.length = 0;
  await h.auto.noteChange('a');
  h.advance(30000); await h.auto.tick(); assert.deepEqual(h.calls.sync, [], 'still inside the idle delay');
  await h.auto.noteChange('a'); h.advance(45000); await h.auto.tick(); assert.deepEqual(h.calls.sync, [], 'a new change restarts the delay');
  h.advance(16000); await h.auto.tick(); assert.deepEqual(h.calls.sync, ['a']);
  assert.deepEqual(h.auto.pendingChanges(), []);
  await h.auto.noteChange('b'); assert.deepEqual(h.auto.pendingChanges(), ['b']);
  await h.auto.noteLock('b'); await h.auto.tick(); assert.deepEqual(h.calls.sync, ['a', 'b']);
});

for (const trigger of ['tick', 'backUpNow', 'resume', 'flush']) {
  test(`${trigger} keeps writes during upload due at the last write's idle deadline`, async t => {
    const h = await harness(t);
    await h.auto.tick();
    await h.auto.setDrive('b', false);
    await h.auto.noteChange('a');
    h.advance(60000);
    if (trigger === 'resume') await h.auto.pause('a');
    h.hooks.duringSync = async () => {
      h.hooks.duringSync = null;
      await h.auto.noteChange('a');
      h.advance(10000);
      await h.auto.noteChange('a');
      h.advance(40000);
      await h.auto.tick();
      await assert.rejects(h.auto.backUpNow('a'), /current backup/);
    };
    await h.auto[trigger](trigger === 'flush' ? Infinity : 'a');
    assert.deepEqual(h.auto.pendingChanges(), ['a']);
    const row = (await h.auto.status()).drives[0];
    assert.equal(row.phase, 'waiting-idle');
    assert.equal(row.dueAt, Date.parse(h.rows.a.lastResult.verifiedAt) + 20000);
    h.advance(19999);
    await h.auto.tick();
    assert.equal(h.calls.sync.length, 2);
    h.advance(1);
    await h.auto.tick();
    assert.equal(h.calls.sync.length, 3);
    assert.deepEqual(h.auto.pendingChanges(), []);
  });
}

test('a write during preparation survives completion even while settings are loading', async t => {
  const h = await harness(t);
  const configure = h.sync.configure;
  const get = h.settings.get;
  const delayed = Promise.withResolvers();
  let notification;
  h.sync.configure = async (...args) => {
    await configure(...args);
    h.settings.get = () => delayed.promise;
    notification = h.auto.noteChange('a');
    h.advance(20000);
  };
  await h.auto.tick();
  assert.deepEqual(h.auto.pendingChanges(), ['a']);
  h.settings.get = get;
  delayed.resolve(await get());
  await notification;
  assert.equal((await h.auto.status()).drives[0].dueAt, Date.parse(h.rows.a.lastResult.verifiedAt) + 40000);
});

test('resuming a live snapshot keeps changes from its pause and upload', async t => {
  const h = await harness(t);
  const original = h.sync.status;
  const released = Promise.withResolvers();
  const paused = Promise.withResolvers();
  h.sync.status = async id => ({ ...await original(id), activeOperation: h.paused.has(id) ? { sessionId: id } : null });
  h.sync.resume = async id => {
    h.paused.delete(id);
    released.resolve();
    return { resumed: true, result: await running };
  };
  h.hooks.duringSync = async () => {
    await h.auto.pause('a');
    paused.resolve();
    await released.promise;
    await h.auto.noteChange('a');
  };
  const running = h.auto.tick();
  await paused.promise;
  await h.auto.noteChange('a');
  await h.auto.resume('a');
  assert.deepEqual(h.auto.pendingChanges(), ['a']);
  assert.equal((await h.auto.status()).drives[0].phase, 'waiting-idle');
});

test('status reconciliation after a drive pause keeps the newer write deadline', async t => {
  const h = await harness(t);
  h.hooks.duringSync = async () => {
    await h.auto.noteChange('a');
    h.advance(15000);
    throw Error('Backup paused while you used the drive; it will resume.');
  };
  await h.auto.tick();
  h.hooks.duringSync = null;
  await h.sync.sync('a');
  const row = (await h.auto.status()).drives[0];
  assert.equal(row.phase, 'waiting-idle');
  assert.equal(row.dirty, true);
  assert.equal(row.dueAt, Date.parse(row.lastBackup) + 45000);
});

test('a lock during upload makes the queued write immediately due', async t => {
  const h = await harness(t);
  h.hooks.duringSync = async () => {
    h.hooks.duringSync = null;
    await h.auto.noteChange('a');
    await h.auto.noteLock('a');
  };
  await h.auto.tick();
  await h.auto.tick();
  assert.deepEqual(h.calls.sync, ['a', 'a']);
  assert.deepEqual(h.auto.pendingChanges(), []);
});

test('a drive switched off is never backed up automatically', async t => {
  const h = await harness(t);
  await h.auto.setDrive('a', false);
  await h.auto.tick(); await h.auto.tick();
  assert.deepEqual(h.calls.sync, ['b']);
  const status = await h.auto.status();
  assert.equal(status.drives.find(x => x.sessionId === 'a').phase, 'off');
});

test('failures retry after 1, 5 and 15 minutes, then hourly, and offline drives wait for the connection', async t => {
  assert.deepEqual(RETRY_MINUTES, [1, 5, 15, 60]);
  const h = await harness(t, { failures: 5, drives: [{ sessionId: 'a', name: 'Work', storageDir: 'C:\\s\\a', transport: 'folder' }] });
  await h.auto.tick(); assert.equal(h.calls.sync.length, 1);
  let status = (await h.auto.status()).drives[0]; assert.equal(status.phase, 'needs-attention'); assert.equal(status.failures, 1);
  for (const [minutes, expected] of [[1, 2], [5, 3], [15, 4], [60, 5]]) {
    h.advance(minutes * 60000 - 1000); await h.auto.tick(); assert.equal(h.calls.sync.length, expected - 1, `not before ${minutes} min`);
    h.advance(1000); await h.auto.tick(); assert.equal(h.calls.sync.length, expected, `after ${minutes} min`);
  }
  h.setOnline(false); h.advance(60 * 60000); await h.auto.tick(); assert.equal(h.calls.sync.length, 5, 'no attempt while offline');
  h.setOnline(true); await h.auto.tick(); assert.equal(h.calls.sync.length, 6, 'the hourly retry runs once the connection is back');
  status = (await h.auto.status()).drives[0]; assert.equal(status.phase, 'idle'); assert.equal(status.failures, 0);
});

test('a failure while offline waits for the connection and retries as soon as it returns', async t => {
  const h = await harness(t, { failures: 1, drives: [{ sessionId: 'a', name: 'Work', storageDir: 'C:\\s\\a', transport: 'folder' }] });
  h.hooks.duringSync = () => h.setOnline(false);
  await h.auto.tick();
  assert.equal((await h.auto.status()).drives[0].phase, 'waiting-connection');
  h.hooks.duringSync = null;
  await h.auto.tick(); assert.equal(h.calls.sync.length, 1, 'nothing runs while offline');
  h.setOnline(true); h.advance(1000);
  await h.auto.tick();
  assert.equal(h.calls.sync.length, 2, 'reconnect retries at once instead of waiting out the backoff');
});

test('move to its own repository reconfigures only that drive and queues a backup', async t => {
  const h = await harness(t);
  await h.auto.tick(); h.calls.ensure.length = 0;
  await h.auto.moveToOwnRepository('a');
  assert.deepEqual(h.calls.ensure, ['someone/mfe-work']);
  assert.equal(h.rows.a.repository, 'someone/mfe-work');
  await h.auto.tick(); assert.equal(h.calls.sync.at(-1), 'a');
});

test('closing backs up drives with pending changes, and nothing else', async t => {
  const h = await harness(t);
  await h.auto.tick(); await h.auto.tick(); h.calls.sync.length = 0;
  await h.auto.noteChange('b');
  const result = await h.auto.flush(Date.parse('2026-11-17T11:00:00Z'));
  assert.equal(result.started, 1); assert.deepEqual(h.calls.sync, ['b']);
  await h.settings.update({ onLock: false }); await h.auto.noteChange('a');
  assert.equal((await h.auto.flush(Date.parse('2026-11-17T11:00:00Z'))).started, 0, 'back up on lock off also skips the close');
});

test('a person-paused drive stays paused through schedule, close and status until resumed', async t => {
  const h = await harness(t);
  await h.auto.tick(); await h.auto.tick(); h.calls.sync.length = 0;
  assert.deepEqual(await h.auto.pause('a'), { pausing: true });
  assert.deepEqual(await h.auto.pause('b'), { pausing: true });
  const pausedStatus = await h.auto.status();
  const pausedDrive = pausedStatus.drives.find(drive => drive.sessionId === 'a');
  assert.equal(pausedDrive.phase, 'paused'); assert.equal(pausedDrive.pausedByUser, true); assert.equal(pausedDrive.progress?.step, 'uploading');
  h.advance(2 * 3600000); await h.auto.tick();
  assert.deepEqual(h.calls.sync, [], 'the schedule does not resume a person-paused drive');
  await h.auto.noteChange('a');
  assert.equal((await h.auto.flush(Date.parse('2026-11-17T13:00:00Z'))).started, 0, 'closing does not resume it');
  assert.deepEqual(h.calls.sync, []);
  const resumed = await h.auto.resume('a');
  assert.equal(resumed.resumed, true); assert.deepEqual(h.calls.sync, ['a']);
  const after = (await h.auto.status()).drives.find(drive => drive.sessionId === 'a');
  assert.equal(after.phase, 'idle'); assert.equal(after.pausedByUser, false); assert.equal(after.dirty, false);
});

test('renderer requests for automatic backup carry only settings and a session id', async () => {
  const { validateRequest } = await import('../src/main/validation.js');
  assert.deepEqual(validateRequest('autoBackupStatus', {}), {});
  assert.deepEqual(validateRequest('autoBackupUpdate', { idleDelaySeconds: 120 }), { idleDelaySeconds: 120 });
  assert.deepEqual(validateRequest('autoBackupSetDrive', { sessionId: 'abc-1', enabled: false }), { sessionId: 'abc-1', enabled: false });
  assert.deepEqual(validateRequest('autoBackupPrune', { sessionId: 'abc-1' }), { sessionId: 'abc-1' });
  assert.deepEqual(validateRequest('autoBackupPause', { sessionId: 'abc-1' }), { sessionId: 'abc-1' });
  assert.deepEqual(validateRequest('autoBackupResume', { sessionId: 'abc-1' }), { sessionId: 'abc-1' });
  assert.deepEqual(validateRequest('pauseRegistryStorage', {}), {});
  assert.deepEqual(validateRequest('resumeRegistryStorage', {}), {});
  for (const [method, value] of [['autoBackupStatus', { x: 1 }], ['autoBackupUpdate', { repository: 'a/b' }], ['autoBackupSetDrive', { sessionId: '../x', enabled: true }],
    ['autoBackupNow', { sessionId: 'a', repository: 'x/y' }], ['autoBackupPause', {}], ['autoBackupResume', { sessionId: 'a', x: 1 }], ['autoBackupMove', {}], ['autoBackupUpdate', { retention: { keepLatest: 1000, keepDaily: 0, keepWeekly: 0 } }]])
    assert.throws(() => validateRequest(method, value), undefined, method);
});
