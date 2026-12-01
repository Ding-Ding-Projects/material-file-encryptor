import test from 'node:test';
import assert from 'node:assert/strict';
import {splitFailures, damageFailures, describeFailure, createAlarmGate, createProtectWatcher, ALARM_KINDS} from '../src/renderer/features/moments/protect-alarms.js';

const row = (patch = {}) => ({id: 'a', role: 'share', kind: 'folder', label: 'USB backup', path: 'E:\\Parts', enabled: true, connected: true, lastError: '', behindParts: 0, ...patch});
const status = (locations, patch = {}) => ({enabled: true, plan: {unavailableCount: 0}, locations, ...patch});

test('exactly three kinds of failure can raise the alarm', () => {
  assert.deepEqual([...ALARM_KINDS], ['sync-failed', 'disk-missing', 'part-damaged']);
});

test('a Cheap LFS location with a last error is a failed sync, and a healthy one is not', () => {
  const failures = splitFailures(status([row({id: 'main', label: '', connected: true}), row({id: 'lfs', kind: 'cheaplfs', role: 'mirror', label: 'Cheap LFS', lastError: 'GitHub refused the upload', behindParts: 4}), row({id: 'ok', kind: 'cheaplfs', label: 'Quiet'})]));
  assert.equal(failures.length, 1);
  assert.deepEqual({kind: failures[0].kind, key: failures[0].key, error: failures[0].error, behindParts: failures[0].behindParts}, {kind: 'sync-failed', key: 'sync:lfs', error: 'GitHub refused the upload', behindParts: 4});
});

test('a switched-on folder location that is not connected is a missing disk; the main folder, remote and switched-off locations are not', () => {
  const failures = splitFailures(status([
    row({id: 'main', connected: false}),
    row({id: 'usb', connected: false, label: 'USB backup', path: 'E:\\Parts'}),
    row({id: 'off', connected: false, enabled: false}),
    row({id: 'hub', kind: 'registry', connected: false}),
    row({id: 'm1', role: 'mirror', connected: false, label: 'Mirror disk'})
  ], {plan: {unavailableCount: 7}}));
  assert.deepEqual(failures.map(item => [item.key, item.affectedFiles, item.mirror]), [['disk:usb', 7, false], ['disk:m1', 0, true]]);
});

test('share locations count as missing only while split storage is on, mirrors always', () => {
  const rows = [row({id: 'usb', connected: false}), row({id: 'm1', role: 'mirror', connected: false})];
  assert.deepEqual(splitFailures(status(rows, {enabled: false})).map(item => item.key), ['disk:m1']);
});

test('damage comes only from parts that do not match their check, and missing parts alone are not damage', () => {
  const report = {healthy: false, locations: [{id: 'a', label: 'USB', checkedParts: 20, missingParts: 3, damagedParts: 0}, {id: 'b', label: 'Hub', checkedParts: 20, missingParts: 0, damagedParts: 2}]};
  const failures = damageFailures(report, {copies: 2});
  assert.deepEqual(failures.map(item => [item.key, item.damaged, item.checked, item.copies]), [['damaged:b:2', 2, 20, 2]]);
  assert.equal(damageFailures({id: 'm1', verified: false, checkedParts: 9, missingParts: 0, damagedParts: 1}, {names: {m1: 'Mirror disk'}})[0].name, 'Mirror disk');
  assert.deepEqual(damageFailures(null), []);
  assert.deepEqual(damageFailures({locations: 'nope'}), []);
});

test('the words carry the exact reason, what is safe, the next step and the time, and never invent a number', () => {
  const sync = describeFailure(splitFailures(status([row({id: 'lfs', kind: 'cheaplfs', role: 'mirror', label: 'Cheap LFS', lastError: 'Rate limited', behindParts: 4})]))[0], 'en', new Date(2026, 11, 1, 14, 8));
  assert.equal(sync.title, 'Sync failed');
  assert.equal(sync.reason, 'Real-time sync to Cheap LFS stopped: Rate limited');
  assert.match(sync.details[0].value, /The mirror is 4 parts behind\./);
  assert.equal(sync.details.at(-1).value, '2026-12-01 14:08');
  const quiet = describeFailure({kind: 'sync-failed', key: 'sync:x', name: 'Cheap LFS', mirror: true, error: 'No route', behindParts: 0}, 'en');
  assert.doesNotMatch(quiet.details[0].value, /behind/);
  const disk = describeFailure(splitFailures(status([row({id: 'usb', connected: false})], {plan: {unavailableCount: 3}}))[0], 'en');
  assert.equal(disk.reason, 'USB backup (E:\\Parts) is not connected.');
  assert.match(disk.details[0].value, /3 files cannot be opened/);
  const none = describeFailure(splitFailures(status([row({id: 'usb', connected: false})]))[0], 'en');
  assert.match(none.details[0].value, /No file is affected right now/);
  const damaged = describeFailure(damageFailures({locations: [{id: 'b', label: 'Hub', checkedParts: 21, damagedParts: 1}]}, {copies: 1})[0], 'en');
  assert.equal(damaged.reason, '1 of 21 parts at Hub do not match their check.');
  assert.doesNotMatch(damaged.details[0].value, /stored/);
});

test('Cantonese and bilingual wording exist for every kind', () => {
  for (const failure of [{kind: 'sync-failed', key: 's', name: 'N', error: 'E', mirror: false}, {kind: 'disk-missing', key: 'd', name: 'N', path: 'E:\\', affectedFiles: 2}, {kind: 'part-damaged', key: 'p', name: 'N', damaged: 1, checked: 3, copies: 2}]) {
    const en = describeFailure(failure, 'en'), yue = describeFailure(failure, 'yue'), both = describeFailure(failure, 'bilingual');
    assert.notEqual(yue.title, en.title); assert.notEqual(yue.reason, en.reason); assert.ok(both.title.includes(en.title) && both.title.includes(yue.title));
    assert.ok(/[\u4e00-\u9fff]/.test(yue.details[1].value) && /[\u4e00-\u9fff]/.test(yue.actions[0].label));
  }
});

test('the gate raises a failure once while it lasts, again after it clears, and per distinct failure', () => {
  const played = [];
  const gate = createAlarmGate({play: description => { played.push(description.reason); return true; }});
  const lfs = row({id: 'lfs', kind: 'cheaplfs', label: 'Cheap LFS', lastError: 'Boom'});
  const usb = row({id: 'usb', connected: false});
  assert.equal(gate.observe(splitFailures(status([lfs]))), 1);
  assert.equal(gate.observe(splitFailures(status([lfs]))), 0, 'a poll that sees the same failure is silent');
  assert.equal(gate.observe(splitFailures(status([lfs, usb]))), 1, 'a second, different failure is raised');
  assert.equal(gate.observe(splitFailures(status([lfs, usb]))), 0);
  assert.equal(played.length, 2);
  gate.observe(splitFailures(status([lfs])));
  assert.equal(gate.observe(splitFailures(status([lfs, usb]))), 1, 'a failure that returns after it cleared is raised again');
  gate.observe(splitFailures(status([])));
  assert.deepEqual(gate.activeKeys, []);
  assert.equal(played.length, 3);
});

test('scopes clear only their own failures, so a status poll never forgets a damage report', () => {
  const gate = createAlarmGate({play: () => true});
  gate.observe(damageFailures({locations: [{id: 'b', checkedParts: 5, damagedParts: 1}]}), 'verify');
  gate.observe([], 'status');
  assert.deepEqual(gate.activeKeys, ['damaged:b:1']);
  assert.equal(gate.observe(damageFailures({locations: [{id: 'b', checkedParts: 5, damagedParts: 1}]}), 'verify'), 0);
  gate.observe([], 'verify');
  assert.deepEqual(gate.activeKeys, []);
});

test('when the alarm does not play the same words go to the plain error surface, and a throwing surface never breaks the gate', () => {
  const plain = [];
  const gate = createAlarmGate({play: () => false, fallback: description => plain.push(description)});
  gate.observe(splitFailures(status([row({id: 'usb', connected: false})])));
  assert.equal(plain.length, 1); assert.equal(plain[0].reason, 'USB backup (E:\\Parts) is not connected.');
  const broken = createAlarmGate({play: () => { throw Error('stage failed'); }, fallback: () => { throw Error('surface failed'); }});
  assert.doesNotThrow(() => broken.observe(splitFailures(status([row({id: 'usb', connected: false})]))));
});

test('the watcher reads the status on a timer, never overlaps, skips while hidden and survives a failed read', async () => {
  const timers = [];
  let reads = 0, fail = false, hidden = false, release = null;
  const raised = [];
  const gate = createAlarmGate({play: description => { raised.push(description.title); return true; }});
  const watcher = createProtectWatcher({
    gate, intervalMs: 5000, isHidden: () => hidden, setTimer: fn => { timers.push(fn); return timers.length; }, clearTimer: () => {},
    getStatus: async () => { reads++; if (fail) throw Error('locked'); if (release) await release; return status([row({id: 'usb', connected: false})]); }
  });
  watcher.start(); assert.equal(timers.length, 1);
  await timers.shift()(); assert.equal(raised.length, 1); assert.equal(timers.length, 1, 'the next read is scheduled');
  await timers.shift()(); assert.equal(raised.length, 1, 'the same failure is not raised again');
  fail = true; assert.equal(await watcher.check(), false); assert.deepEqual(gate.activeKeys, ['disk:usb'], 'a failed read changes nothing');
  fail = false; hidden = true; const before = reads; assert.equal(await watcher.check(), false); assert.equal(reads, before, 'a hidden page reads nothing');
  hidden = false;
  let open; release = new Promise(resolve => { open = resolve; });
  const first = watcher.check(); const second = await watcher.check(); assert.equal(second, false, 'two reads never overlap'); open(); assert.equal(await first, true);
  watcher.stop(); watcher.observe(status([]));
  assert.deepEqual(gate.activeKeys, [], 'a status the page already read clears the failure');
});
