import test from 'node:test';
import assert from 'node:assert/strict';
import { backupStage, wavePath, rayPaths, STAGE_KINDS, WAVE_WIDTH } from '../src/renderer/features/storage-maintenance/backup-stage-model.js';
import { STAGE_COPY } from '../src/renderer/features/storage-maintenance/backup-stage-copy.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const drive = (patch = {}) => ({ sessionId: 's', name: 'Work', enabled: true, phase: 'idle', dirty: false, lastBackup: null, repository: 'me/backups', visibility: 'public', progress: null, lastError: '', ...patch });
const status = (drives, patch = {}) => ({ settings: { enabled: true, idleDelaySeconds: 60 }, signedIn: true, online: true, noticeRequired: false, drives, ...patch });
const uploading = { step: 'uploading', unit: 'parts', completedFiles: 38, totalFiles: 60, completedBytes: 38, totalBytes: 60, snapshotFiles: 140, snapshotBytes: 140, stepStartedAt: NOW - 10000 };

test('the stage follows sign-in, the notice, the switch, a running drive, a failing drive, connection and the latest backup', () => {
  assert.equal(backupStage(null).kind, 'loading');
  assert.deepEqual(backupStage(status([], { signedIn: false })), { kind: 'empty', reason: 'signed-out' });
  assert.deepEqual(backupStage(status([], { noticeRequired: true })), { kind: 'empty', reason: 'notice' });
  assert.deepEqual(backupStage(status([], { settings: { enabled: false } })), { kind: 'empty', reason: 'off' });
  assert.deepEqual(backupStage(status([drive()])), { kind: 'empty', reason: 'nothing' });
  assert.equal(backupStage(status([drive({ lastBackup: '2026-12-01T11:00:00Z' })], { online: false })).kind, 'waiting');
  assert.equal(backupStage(status([drive({ phase: 'waiting-connection' })])).kind, 'waiting');
  for (const kind of ['loading', 'empty', 'waiting', 'running', 'paused', 'failed', 'done']) assert.ok(STAGE_KINDS.includes(kind));
});

test('a running drive shows its real name, repository, step and counts, and nothing it does not know', () => {
  const stage = backupStage(status([drive({ phase: 'backing-up', progress: uploading })]), NOW);
  assert.equal(stage.kind, 'running');
  assert.deepEqual([stage.name, stage.repository, stage.step, stage.done, stage.total, stage.percent], ['Work', 'me/backups', 'uploading', 38, 60, 63]);
  const bare = backupStage(status([drive({ phase: 'backing-up', progress: { step: 'discovering' } })]), NOW);
  assert.deepEqual([bare.done, bare.total, bare.percent, bare.remainingMs], [null, null, null, null], 'unknown figures stay null');
  assert.equal(backupStage(status([drive({ phase: 'backing-up', enabled: false, progress: uploading })]), NOW).kind, 'running', 'a running backup shows even when the drive switch is off');
});

test('a failure shows the exact reason the host reported, and invents none when there is none', () => {
  const stage = backupStage(status([drive({ phase: 'needs-attention', lastError: 'Docker Hub refused the upload: the sign-in has expired.', progress: uploading })]), NOW);
  assert.equal(stage.kind, 'failed'); assert.equal(stage.error, 'Docker Hub refused the upload: the sign-in has expired.');
  assert.deepEqual(stage.sentBeforeStop, { done: 38, total: 60, unit: 'parts' });
  const quiet = backupStage(status([drive({ phase: 'needs-attention' })]), NOW);
  assert.equal(quiet.error, ''); assert.equal(quiet.sentBeforeStop, null);
  assert.equal(backupStage(status([drive({ phase: 'needs-attention' }), drive({ sessionId: 't', phase: 'needs-attention' })]), NOW).count, 2);
  assert.equal(backupStage(status([drive({ phase: 'needs-attention', enabled: false })]), NOW).kind, 'empty', 'a switched-off drive does not raise attention');
});

test('running wins over a failure on another drive, and a failure wins over done', () => {
  assert.equal(backupStage(status([drive({ phase: 'needs-attention' }), drive({ sessionId: 'b', phase: 'backing-up', progress: uploading })]), NOW).kind, 'running');
  assert.equal(backupStage(status([drive({ phase: 'needs-attention', lastBackup: '2026-12-01T11:00:00Z' })]), NOW).kind, 'failed');
});

test('done names the most recent backup and counts the drives that are really up to date', () => {
  const stage = backupStage(status([drive({ name: 'Old', lastBackup: '2026-11-30T11:00:00Z' }), drive({ sessionId: 'b', name: 'New', lastBackup: '2026-12-01T11:00:00Z' }), drive({ sessionId: 'c', name: 'Queued', dirty: true, lastBackup: '2026-11-29T11:00:00Z' })]), NOW);
  assert.deepEqual([stage.kind, stage.name, stage.upToDate, stage.drives], ['done', 'New', 2, 3]);
});

test('the wave and the rays are drawn from numbers, not stored', () => {
  assert.match(wavePath(), /^M0 7(q[-\d. ]+t[-\d. ]+)+$/);
  assert.equal((wavePath().match(/q/g) || []).length, WAVE_WIDTH / 50);
  assert.equal(rayPaths().length, 12);
  assert.equal(new Set(rayPaths()).size, 12);
});

test('every word of the panel has Cantonese wording and no em dash', () => {
  for (const [key, [en, yue]] of Object.entries(STAGE_COPY)) {
    assert.ok(en && yue, `${key} needs both languages`);
    if (/[A-Za-z]/.test(en.replace(/\{\w+\}/g, ''))) assert.notEqual(yue, en, `${key} needs its own Cantonese wording`);
    assert.ok(!en.includes('—') && !yue.includes('—'), `${key} must not contain an em dash`);
    assert.deepEqual([...en.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort(), [...yue.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort(), `${key} keeps the same placeholders`);
  }
});

// ---- the view, in a small stand-in document -----------------------------------------------------------------
class Node {
  constructor(tag) { this.localName = tag; this.children = []; this.attributes = {}; this.dataset = {}; this.listeners = {}; this.className = ''; this.textContent = ''; this.styleValues = {}; this.style = { setProperty: (name, value) => { this.styleValues[name] = value; } }; this.removed = false; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  get firstChild() { return this.children[0] ?? null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  remove() { this.removed = true; }
  all() { return [this, ...this.children.flatMap(child => child.all())]; }
}
const doc = { createElement: tag => new Node(tag), createElementNS: (_ns, tag) => new Node(tag) };
globalThis.document = doc;
const { createBackupStage } = await import('../src/renderer/features/storage-maintenance/backup-stage.js');
const find = (stage, test) => stage.element.all().filter(test);
const ctx = (extra = {}) => ({ language: 'en', when: () => '2 min ago', bytesText: value => `${value} B`, formatDuration: ms => `${Math.round(ms / 1000)}s`, actions: {}, ...extra });

test('the running view shows the real figures, an estimate only when one exists, and patches in place', () => {
  const stage = createBackupStage(doc);
  stage.update(backupStage(status([drive({ phase: 'backing-up', progress: uploading })]), NOW), ctx());
  assert.equal(stage.element.dataset.stage, 'running');
  const title = find(stage, n => n.className === 'stage-title')[0], num = find(stage, n => n.className === 'stage-num')[0], fill = find(stage, n => n.className === 'stage-fill')[0];
  assert.equal(title.textContent, 'Sending parts');
  assert.match(find(stage, n => n.className === 'stage-text')[0].textContent, /Work to me\/backups\. You can keep working\./);
  assert.match(num.textContent, /38 of 60 parts, 63%/);
  assert.match(num.textContent, /Full snapshot: 140 B, 140 files/);
  assert.match(num.textContent, /Average 4 B\/s/);
  assert.match(num.textContent, /Elapsed 10s/);
  assert.equal(fill.styleValues.width, '63%');
  const scene = find(stage, n => n.className === 'stage-scene')[0];
  stage.update(backupStage(status([drive({ phase: 'backing-up', progress: { ...uploading, completedFiles: 45, completedBytes: 45 } })]), NOW), ctx());
  assert.equal(find(stage, n => n.className === 'stage-scene')[0], scene, 'a refresh keeps the same drawn scene, so nothing restarts');
  assert.equal(find(stage, n => n.className === 'stage-fill')[0], fill);
  assert.equal(fill.styleValues.width, '75%');
  const bar = find(stage, n => n.className === 'stage-bar')[0];
  assert.equal(bar.attributes['aria-valuenow'], '75');
  stage.update(backupStage(status([drive({ phase: 'backing up', progress: null })]), NOW), ctx());
});

test('a cancelled backup shows the stopped counts and continues on the displayed drive', () => {
  const stage = createBackupStage(doc);
  let selected = null;
  const card = backupStage(status([drive({ phase: 'idle', cancelledBackup: true, progress: uploading })]), NOW);
  stage.update(card, ctx({ actions: { retry: id => { selected = id; }, cancel: () => assert.fail() } }));
  assert.equal(find(stage, n => n.className === 'stage-title')[0].textContent, 'Backup cancelled');
  assert.match(find(stage, n => n.className === 'stage-num')[0].textContent, /38 of 60.*63%/);
  const controls = find(stage, n => n.localName === 'button');
  assert.deepEqual(controls.map(n => n.children[1].textContent), ['Continue backup']);
  controls[0].listeners.click();
  assert.equal(selected, 's');
});

test('a paused backup keeps its real progress and offers Resume and Cancel', () => {
  const paused = backupStage(status([drive({ phase: 'paused', pausedByUser: true, progress: uploading })]), NOW);
  assert.equal(paused.kind, 'paused');
  assert.deepEqual([paused.name, paused.repository, paused.step, paused.done, paused.total, paused.percent], ['Work', 'me/backups', 'uploading', 38, 60, 63]);
  const stage = createBackupStage(doc); let resumed = null, cancelled = 0;
  stage.update(paused, ctx({ actions: { resume: id => { resumed = id; }, cancel: () => { cancelled++; } } }));
  assert.equal(find(stage, n => n.className === 'stage-title')[0].textContent, 'Backup paused');
  assert.match(find(stage, n => n.className === 'stage-text')[0].textContent, /Uploaded parts are kept\. Resume when you are ready\./);
  assert.deepEqual(find(stage, n => n.localName === 'button').map(n => n.children[1].textContent), ['Resume backup', 'Cancel']);
  find(stage, n => n.localName === 'button')[0].listeners.click();
  assert.deepEqual([resumed, cancelled], ['s', 0]);
  const running = createBackupStage(doc); let pausedId = null;
  running.update(backupStage(status([drive({ phase: 'backing-up', progress: uploading })]), NOW), ctx({ actions: { pause: id => { pausedId = id; } } }));
  assert.deepEqual(find(running, n => n.localName === 'button').map(n => n.children[1].textContent), ['Pause backup']);
  find(running, n => n.localName === 'button')[0].listeners.click();
  assert.equal(pausedId, 's');
  stage.update(backupStage(status([drive({ phase: 'paused', pausedByUser: true })]), NOW), ctx({ actions: {} }));
  assert.deepEqual(find(stage, n => n.localName === 'button'), [], 'no action the page cannot do is offered');
});

test('an unknown percent shows an indeterminate bar and no number', () => {
  const stage = createBackupStage(doc);
  stage.update(backupStage(status([drive({ phase: 'backing-up', progress: { step: 'discovering' } })]), NOW), ctx());
  const bar = find(stage, n => n.className === 'stage-bar')[0];
  assert.equal(bar.dataset.indeterminate, 'true'); assert.equal(bar.attributes['aria-valuenow'], undefined);
  assert.equal(find(stage, n => n.className === 'stage-num')[0].textContent, '');
});

test('the failed view says the exact reason, what is safe, and offers only the actions the page can do', () => {
  const stage = createBackupStage(doc);
  const failed = backupStage(status([drive({ phase: 'needs-attention', lastError: 'Sign-in expired.' })]), NOW);
  let retried = null, shown = null;
  stage.update(failed, ctx({ actions: { retry: id => { retried = id; }, details: id => { shown = id; } } }));
  assert.equal(find(stage, n => n.className === 'stage-title')[0].textContent, 'Needs attention');
  assert.equal(find(stage, n => n.className === 'stage-text')[0].textContent, 'Work: Sign-in expired.');
  assert.match(find(stage, n => n.className === 'stage-num')[0].textContent, /Your files on this PC are not changed\./);
  const labels = find(stage, n => n.localName === 'button').map(n => n.children[1].textContent);
  assert.deepEqual(labels, ['Back up again', 'Show details']);
  find(stage, n => n.localName === 'button')[0].listeners.click(); find(stage, n => n.localName === 'button')[1].listeners.click();
  assert.deepEqual([retried, shown], ['s', 's']);
  stage.update(failed, ctx({ actions: {} }));
  assert.deepEqual(find(stage, n => n.localName === 'button'), [], 'no action the page cannot do is offered');
});

test('Cantonese and bilingual modes translate the panel', () => {
  const stage = createBackupStage(doc);
  stage.update(backupStage(status([drive({ phase: 'backing-up', progress: uploading })]), NOW), ctx({ language: 'yue' }));
  assert.equal(find(stage, n => n.className === 'stage-title')[0].textContent, '傳送緊分段');
  stage.update(backupStage(status([drive({ phase: 'backing-up', progress: uploading })]), NOW), ctx({ language: 'bilingual' }));
  assert.equal(find(stage, n => n.className === 'stage-title')[0].textContent, 'Sending parts · 傳送緊分段');
});

test('the empty views never promise an action the page lacks, and done offers Restore only when it can', () => {
  const stage = createBackupStage(doc);
  stage.update(backupStage(status([], { signedIn: false }), NOW), ctx({ actions: { settings: () => {} } }));
  assert.equal(find(stage, n => n.className === 'stage-title')[0].textContent, 'Sign in to Docker Hub');
  assert.deepEqual(find(stage, n => n.localName === 'button').map(n => n.children[1].textContent), ['Backup settings']);
  stage.update(backupStage(status([drive({ lastBackup: '2026-12-01T11:00:00Z' })]), NOW), ctx({ actions: {} }));
  assert.equal(find(stage, n => n.className === 'stage-title')[0].textContent, 'Everything is backed up');
  assert.deepEqual(find(stage, n => n.localName === 'button'), []);
  assert.equal(find(stage, n => n.className === 'stage-text')[0].textContent, 'Work was backed up 2 min ago.');
});

test('a status read that failed says so instead of reading the drive list forever', () => {
  assert.equal(backupStage(null, NOW).kind, 'loading', 'still loading before any answer');
  assert.deepEqual(backupStage(null, NOW, { readFailed: true }), { kind: 'empty', reason: 'unreadable' });
  assert.ok(STAGE_COPY.emptyUnreadableTitle && STAGE_COPY.emptyUnreadableText, 'the failed read has its own words in both languages');
  assert.equal(backupStage(status([drive()]), NOW, { readFailed: true }).reason, 'nothing', 'a status that did arrive wins');
});
