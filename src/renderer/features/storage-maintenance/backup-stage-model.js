// What the big status panel on the Docker Hub backup page shows, derived only from the host's automatic backup status.
// Pure: no DOM. Every sentence the panel says rests on a field the host really reported; a figure that is not known is
// left out rather than guessed. The kinds are loading, empty, running, failed, waiting and done.
import { bucketOf, runningStrip } from './auto-backup/list-model.js';
import { progressView } from './registry-progress.js';

export const STAGE_KINDS = Object.freeze(['loading', 'empty', 'running', 'paused', 'failed', 'waiting', 'done']);
export const WAVE_WIDTH = 1000;

/** A repeating wave one thousand units wide, for the progress line. Pure so it can be tested. */
export function wavePath(width = WAVE_WIDTH, amplitude = 5, half = 25) {
  const middle = 7;
  let path = `M0 ${middle}`;
  for (let x = 0; x < width; x += half * 2) path += `q${half / 2} ${-amplitude * 2} ${half} 0t${half} 0`;
  return path;
}

/** Rays around the finished seal: twelve short strokes, from an inner to an outer radius. */
export function rayPaths(count = 12, cx = 300, cy = 130, inner = 96, outer = 124) {
  return Array.from({ length: count }, (_unused, index) => {
    const angle = index / count * Math.PI * 2 - Math.PI / 2, cos = Math.cos(angle), sin = Math.sin(angle);
    return `M${Math.round(cx + cos * inner)} ${Math.round(cy + sin * inner)}L${Math.round(cx + cos * outer)} ${Math.round(cy + sin * outer)}`;
  });
}

const nameOf = drive => String(drive.name || drive.sessionId || '');
const text = value => typeof value === 'string' ? value.trim().slice(0, 300) : '';

/** The panel's state for the current status. `now` is only used to read progress timings. */
export function backupStage(status, now = Date.now(), { readFailed = false } = {}) {
  // A status read that failed is not still loading: the stage says so instead of reading forever.
  if (!status) return readFailed ? { kind: 'empty', reason: 'unreadable' } : { kind: 'loading' };
  if (!status.signedIn) return { kind: 'empty', reason: 'signed-out' };
  if (status.noticeRequired) return { kind: 'empty', reason: 'notice' };
  if (!status.settings?.enabled) return { kind: 'empty', reason: 'off' };
  const drives = Array.isArray(status.drives) ? status.drives : [];
  const run = runningStrip(status, now);
  if (run) {
    const drive = drives.find(item => item.sessionId === run.sessionId);
    return { kind: 'running', ...run, repository: text(drive?.repository), cancelable: true };
  }
  const paused = drives.filter(drive => drive.phase === 'paused' && drive.pausedByUser);
  if (paused.length) {
    const first = paused[0], view = progressView(first.progress, now);
    return { kind: 'paused', sessionId: first.sessionId, name: nameOf(first), count: paused.length, repository: text(first.repository), cancelable: true,
      step: view?.step ?? null, unit: view?.unit ?? null, done: view?.done ?? null, total: view?.total ?? null, percent: view?.percent ?? null,
      rate: view?.rate ?? null, remainingMs: view?.remainingMs ?? null, elapsedMs: view?.elapsedMs ?? null, totalElapsedMs: view?.totalElapsedMs ?? null,
      snapshotFiles: view?.snapshotFiles ?? null, snapshotBytes: view?.snapshotBytes ?? null,
      bytesDone: view?.bytesDone ?? null, bytesTotal: view?.bytesTotal ?? null };
  }
  const active = drives.filter(drive => drive.enabled && drive.phase !== 'unavailable');
  const failing = active.filter(drive => drive.phase === 'needs-attention');
  if (failing.length) {
    const first = failing[0];
    const view = progressView(first.progress, now);
    return { kind: 'failed', sessionId: first.sessionId, name: nameOf(first), count: failing.length, error: text(first.lastError), sentBeforeStop: view && view.done !== null && view.total !== null ? { done: view.done, total: view.total, unit: view.unit } : null };
  }
  if (!status.online || active.some(drive => drive.phase === 'waiting-connection')) return { kind: 'waiting' };
  const stopped = active.filter(drive => drive.cancelledBackup).sort((a, b) => (b.cancelledAt ?? 0) - (a.cancelledAt ?? 0))[0];
  if (stopped) {
    const view = progressView(stopped.progress, now);
    return { kind: 'paused', reason: 'cancelled', sessionId: stopped.sessionId, name: nameOf(stopped),
      repository: text(stopped.repository), cancelable: false, step: view?.step ?? null,
      unit: view?.unit ?? null, done: view?.done ?? null, total: view?.total ?? null, percent: view?.percent ?? null,
      bytesDone: view?.bytesDone ?? null, bytesTotal: view?.bytesTotal ?? null, remainingMs: null };
  }
  const stamped = active.map(drive => ({ drive, time: Date.parse(drive.lastBackup ?? '') })).filter(item => Number.isFinite(item.time)).sort((a, b) => b.time - a.time);
  if (!stamped.length) return { kind: 'empty', reason: 'nothing' };
  const latest = stamped[0];
  return { kind: 'done', sessionId: latest.drive.sessionId, name: nameOf(latest.drive), lastBackup: latest.drive.lastBackup, repository: text(latest.drive.repository), upToDate: active.filter(drive => bucketOf(drive) === 'ok').length, drives: active.length };
}
