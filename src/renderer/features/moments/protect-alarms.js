// Real failures that raise the alarm moment. Exactly three kinds exist, each read from data the host really reports:
//  - sync-failed:  a Cheap LFS location (the real-time mirror or a share) reports a last error.
//  - disk-missing: a folder location (a split disk or a mirror disk) that is switched on is not connected.
//  - part-damaged: a verification found parts that no longer match their check.
// Everything here is pure except the gate, which only calls the two functions it is given. A failure is announced once
// while it lasts; it can be announced again only after it has cleared and returned. Nothing here throws.
import {localized} from '../../../shared/surface/localization.js';
import {formatTime} from '../split-storage/model.js';

export const ALARM_KINDS = Object.freeze(['sync-failed', 'disk-missing', 'part-damaged']);

const COPY = {
  titleSync: ['Sync failed', '同步失敗'],
  titleDisk: ['Disk not found', '搵唔到磁碟'],
  titleDamaged: ['Damaged part', '分段損毀'],
  reasonSync: ['Real-time sync to {name} stopped: {error}', '即時同步去 {name} 停咗：{error}'],
  reasonDisk: ['{name} ({path}) is not connected.', '{name}（{path}）冇連接。'],
  reasonDiskNoPath: ['{name} is not connected.', '{name} 冇連接。'],
  reasonDamaged: ['{count} of {checked} parts at {name} do not match their check.', '{name} 有 {count} 個分段（共檢查 {checked} 個）同檢查碼唔脗合。'],
  safeSyncMirror: ['Your drive and the copy on this PC are not changed.', '你嘅磁碟同呢部電腦上嘅副本冇受影響。'],
  safeSyncBehind: ['The mirror is {parts} parts behind.', '鏡像落後 {parts} 個分段。'],
  safeSyncShare: ['This failure deleted nothing.', '呢次失敗冇刪除任何嘢。'],
  safeDiskShare: ['{count} files cannot be opened until it is back. Nothing was deleted.', '要等佢接返，先可以開啟 {count} 個檔案。冇刪除任何嘢。'],
  safeDiskNone: ['No file is affected right now. Nothing was deleted.', '而家冇檔案受影響。冇刪除任何嘢。'],
  safeDiskMirror: ['Your drive is not affected. The mirror updates again when the disk is back.', '你嘅磁碟冇受影響。磁碟接返之後，鏡像會再更新。'],
  safeDamaged: ['Nothing was changed: checking only reads parts.', '冇改動任何嘢：檢查只係讀取分段。'],
  safeDamagedCopies: ['Each part is stored {copies} times.', '每個分段儲存咗 {copies} 份。'],
  nextSync: ['Check the connection and the sign-in, then open Split storage and update the mirror.', '檢查網絡同登入，然後打開分散存放再更新鏡像。'],
  nextDisk: ['Reconnect the disk, then open Split storage and refresh.', '重新接返磁碟，然後打開分散存放再重新整理。'],
  nextDamaged: ['Open Split storage and check the other locations.', '打開分散存放，檢查其他位置。'],
  labelSafe: ['What is safe', '安全嘅部分'],
  labelNext: ['Next step', '下一步'],
  labelWhen: ['When', '時間'],
  openSplit: ['Open Split storage', '打開分散存放'],
  main: ['Main folder', '主資料夾']
};
const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (_match, key) => String(values?.[key] ?? ''));
const clip = (value, max) => String(value ?? '').slice(0, max);
const count = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Math.floor(Number(value)) : 0;

/** A location's name for a person. Never empty. */
const nameOf = row => clip(row.id === 'main' ? '' : row.label || row.path || row.repository || row.id, 80);

/** Failures a normalized split status shows right now. A switched-off share location and the main folder never count. */
export function splitFailures(status) {
  const out = [];
  if (!status || typeof status !== 'object' || !Array.isArray(status.locations)) return out;
  const affected = count(status.plan?.unavailableCount);
  for (const row of status.locations) {
    if (!row || typeof row !== 'object' || !row.id || row.enabled === false) continue;
    const mirror = row.role === 'mirror';
    if (row.kind === 'cheaplfs' && typeof row.lastError === 'string' && row.lastError.trim()) {
      out.push({kind: 'sync-failed', key: `sync:${row.id}`, locationId: row.id, name: nameOf(row), mirror, error: clip(row.lastError.trim(), 240), behindParts: count(row.behindParts)});
    }
    if (row.kind === 'folder' && row.id !== 'main' && row.connected === false && (mirror || status.enabled === true)) {
      out.push({kind: 'disk-missing', key: `disk:${row.id}`, locationId: row.id, name: nameOf(row), path: clip(row.path, 160), mirror, affectedFiles: mirror ? 0 : affected});
    }
  }
  return out;
}

/** Failures a verification report shows. Accepts the report of the whole split (a list of locations) or of one mirror. */
export function damageFailures(report, {copies = 1, names = {}} = {}) {
  const out = [];
  const rows = Array.isArray(report?.locations) ? report.locations : report && typeof report === 'object' && 'damagedParts' in report ? [report] : [];
  for (const row of rows) {
    const damaged = count(row?.damagedParts);
    if (!row?.id || !damaged) continue;
    out.push({kind: 'part-damaged', key: `damaged:${row.id}:${damaged}`, locationId: String(row.id), name: clip(names[row.id] || row.label || row.id, 80), damaged, checked: Math.max(damaged, count(row.checkedParts)), copies: Math.max(1, count(copies))});
  }
  return out;
}

/** The words for a failure, in the chosen language. `at` is the time it was first seen. */
export function describeFailure(failure, language = 'en', at = new Date()) {
  const L = (key, values) => fill(localized({en: COPY[key][0], yue: COPY[key][1]}, language), values);
  const name = failure.name || L('main');
  let title, reason, safe, next;
  if (failure.kind === 'sync-failed') {
    title = L('titleSync'); reason = L('reasonSync', {name, error: failure.error});
    safe = failure.mirror ? [L('safeSyncMirror'), failure.behindParts ? L('safeSyncBehind', {parts: failure.behindParts}) : ''].filter(Boolean).join(' ') : L('safeSyncShare');
    next = L('nextSync');
  } else if (failure.kind === 'disk-missing') {
    title = L('titleDisk'); reason = failure.path ? L('reasonDisk', {name, path: failure.path}) : L('reasonDiskNoPath', {name});
    safe = failure.mirror ? L('safeDiskMirror') : failure.affectedFiles > 0 ? L('safeDiskShare', {count: failure.affectedFiles}) : L('safeDiskNone');
    next = L('nextDisk');
  } else {
    title = L('titleDamaged'); reason = L('reasonDamaged', {count: failure.damaged, checked: failure.checked, name});
    safe = [L('safeDamaged'), failure.copies >= 2 ? L('safeDamagedCopies', {copies: failure.copies}) : ''].filter(Boolean).join(' ');
    next = L('nextDamaged');
  }
  const when = formatTime(at);
  return {
    title, reason,
    details: [{label: L('labelSafe'), value: safe}, {label: L('labelNext'), value: next}, ...(when ? [{label: L('labelWhen'), value: when}] : [])],
    actions: [{id: 'open-split', label: L('openSplit')}]
  };
}

/**
 * Raises each failure once while it lasts. `play(description)` shows the alarm and returns whether it did; when it did
 * not (the Dramatic moments switch is off, or there is nothing to show), `fallback(description)` puts the same words on
 * the existing error surface, so a failure is never hidden. `observe(failures, scope)` is a full picture of a scope: keys
 * missing from it are cleared, so a failure that returns after clearing is raised again. A key already active is silent.
 */
export function createAlarmGate({play = () => false, fallback = () => {}, language = () => 'en', now = () => new Date()} = {}) {
  const active = new Map(); // key -> scope
  function raise(failure) {
    let description = null;
    try { description = describeFailure(failure, language(), now()); } catch { return false; }
    let played = false;
    try { played = play(description, failure) === true; } catch { played = false; }
    if (!played) { try { fallback(description, failure); } catch { /* the plain surface failing never breaks the caller */ } }
    return true;
  }
  return {
    observe(failures, scope = 'status') {
      const keys = new Set((Array.isArray(failures) ? failures : []).map(failure => failure.key));
      for (const [key, owner] of [...active]) if (owner === scope && !keys.has(key)) active.delete(key);
      let raised = 0;
      for (const failure of Array.isArray(failures) ? failures : []) {
        if (active.has(failure.key)) continue;
        active.set(failure.key, scope);
        if (raise(failure)) raised++;
      }
      return raised;
    },
    get activeKeys() { return [...active.keys()]; },
    clear() { active.clear(); }
  };
}

/**
 * Looks at the split status now and then. `getStatus` returns the host's raw status or throws (locked, unavailable);
 * a failed read leaves everything as it was. Stops when the document is hidden and never overlaps two reads.
 */
export function createProtectWatcher({getStatus, gate, normalize = value => value, intervalMs = 30000, isHidden = () => false, setTimer = (fn, ms) => globalThis.setTimeout(fn, ms), clearTimer = id => globalThis.clearTimeout(id)} = {}) {
  let timer = null, running = false, stopped = true;
  async function check() {
    if (running || isHidden()) return false;
    running = true;
    try { gate.observe(splitFailures(normalize(await getStatus())), 'status'); return true; }
    catch { return false; }
    finally { running = false; }
  }
  const schedule = () => { if (stopped) return; timer = setTimer(async () => { await check(); schedule(); }, intervalMs); };
  return {
    check,
    /** Feeds a status another part of the page already read, so the same failure is never read twice. */
    observe(status) { try { gate.observe(splitFailures(normalize(status)), 'status'); } catch { /* ignore a status the page could not read */ } },
    start() { if (!stopped) return; stopped = false; schedule(); },
    stop() { stopped = true; clearTimer(timer); timer = null; }
  };
}
