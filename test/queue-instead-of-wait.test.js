import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createActionQueue } from '../src/renderer/features/shell/action-queue.js';

function memory() { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }; }

test('a queued action names its job, keeps its place and starts by itself when the job ends', async () => {
  let busy = true; const ran = [];
  const queue = createActionQueue({ storage: memory(), isBusy: () => busy, runners: { lock: async () => ran.push('lock'), sync: async () => ran.push('sync') } });
  const lock = queue.enqueue('lock', 'Lock drive', 'Syncing encrypted files…');
  queue.enqueue('sync', 'Sync encrypted files', 'Syncing encrypted files…');
  assert.equal(queue.enqueue('lock', 'Lock drive', 'x').id, lock.id, 'the same action is not queued twice');
  assert.deepEqual(queue.list().map(item => [item.kind, item.place, item.blocker]), [['lock', 1, 'Syncing encrypted files…'], ['sync', 2, 'Syncing encrypted files…']]);
  await queue.drain(); assert.deepEqual(ran, [], 'nothing starts while the job runs');
  busy = false; await queue.drain();
  assert.deepEqual(ran, ['lock', 'sync']); assert.equal(queue.list().length, 0);
});

test('the queue survives a reload and keeps only actions it knows how to run', async () => {
  const storage = memory(); const ran = [];
  createActionQueue({ storage, isBusy: () => true, runners: { mount: async () => {} } }).enqueue('mount', 'Mount drive', 'Importing files…');
  storage.setItem('mfe.action-queue.v1', JSON.stringify([...JSON.parse(storage.getItem('mfe.action-queue.v1')), { id: 'x', kind: 'format-disk', label: 'Unknown' }]));
  const reloaded = createActionQueue({ storage, isBusy: () => false, runners: { mount: async () => ran.push('mount') } });
  assert.deepEqual(reloaded.list().map(item => item.kind), ['mount']);
  await reloaded.drain(); assert.deepEqual(ran, ['mount']);
});

test('a failed job pauses queued actions with Try again, Run now and Cancel', async () => {
  let busy = true; const ran = [];
  const queue = createActionQueue({ storage: memory(), isBusy: () => busy, runners: { lock: async () => ran.push('lock'), sync: async () => ran.push('sync'), mount: async () => ran.push('mount') } });
  const lock = queue.enqueue('lock', 'Lock drive', 'Sync'); const sync = queue.enqueue('sync', 'Sync', 'Sync'); const mount = queue.enqueue('mount', 'Mount', 'Sync');
  queue.blockerFailed(); busy = false; await queue.drain();
  assert.deepEqual(ran, [], 'paused actions never start on a failed job');
  assert.ok(queue.list().every(item => item.state === 'paused'));
  assert.equal(await queue.runNow(lock.id), true); assert.deepEqual(ran, ['lock']);
  queue.cancel(sync.id); queue.tryAgain(mount.id); await queue.drain();
  assert.deepEqual(ran, ['lock', 'mount']); assert.equal(queue.list().length, 0);
});

test('drive actions and the update install offer Queue instead of greying out while a job runs', () => {
  const app = fs.readFileSync('src/renderer/app.js', 'utf8');
  assert.match(app, /const QUEUEABLE=\{lock:\['lock-button'/);
  for (const kind of ['lock', 'mount', 'sync', 'explorer']) assert.match(app, new RegExp(`${kind}:`));
  assert.match(app, /if \(failed\) actionQueue\?\.blockerFailed\(\)/);
  assert.match(app, /setTimeout\(\(\) => void actionQueue\?\.drain\(\), 0\)/);
  assert.match(app, /state:'queued'/, 'the queue appears in the what-is-happening tab');
  const updates = fs.readFileSync('src/renderer/features/updates/index.js', 'utf8');
  assert.match(updates, /queueable=work&&/); assert.match(updates, /'Queue install'/); assert.match(updates, /void this\.act\('install'\)/);
});

test('a queued import keeps the files chosen at queue time, also after a reload', async () => {
  const storage = memory(); const imported = [];
  createActionQueue({ storage, isBusy: () => true, runners: { import: async () => {} } }).enqueue('import', 'Import files', 'Syncing encrypted files…', { paths: ['a.txt', 'b.txt'] });
  const queue = createActionQueue({ storage, isBusy: () => true, runners: { import: async payload => imported.push(payload.paths) } });
  queue.enqueue('import', 'Import files', 'Syncing encrypted files…', { paths: ['c.txt'] });
  assert.equal(queue.list().length, 2, 'two imports with their own files both wait');
  const reloaded = createActionQueue({ storage, isBusy: () => false, runners: { import: async payload => imported.push(payload.paths) } });
  await reloaded.drain();
  assert.deepEqual(imported, [['a.txt', 'b.txt'], ['c.txt']]);
});

test('import queues with its files chosen first, and Back up now is not greyed out by a running drive job', () => {
  const app = fs.readFileSync('src/renderer/app.js', 'utf8');
  assert.match(app, /import:\['import-button','Import files'\],importEmpty:\['empty-import-button','Import files'\]/);
  assert.match(app, /QUEUE_PREPARE=\{import:async\(\)=>\{const paths=await api\.chooseFiles\(\)/);
  assert.match(app, /\$\('backup-now-button'\)\.disabled = !unlocked;/);
  assert.doesNotMatch(app, /\$\('backup-now-button'\)\.disabled = busy/);
  assert.match(app, /dataset\.appBusy = String\(Boolean\(busy \|\| state\?\.sync\?\.running\)\)/);
});

test('drives that hit a busy backup are queued and back up by themselves when nothing else runs', async () => {

  const source = fs.readFileSync('src/renderer/features/storage-maintenance/backup-all-panel.js', 'utf8');
  assert.match(source, /queueBusyDrives\(status\)/);
  assert.match(source, /row\.errorCode === 'BUSY'/);
  assert.match(source, /if \(this\.appBusy\(\) \|\| this\.pending \|\| this\.status\?\.phase === 'running'\) \{ this\.scheduleQueued\(\); return; \}/);
  const copy = fs.readFileSync('src/renderer/features/storage-maintenance/backup-all-copy.js', 'utf8');
  assert.match(copy, /backupQueued:/); assert.match(copy, /backupCancelQueued:/);
});
