// Pure model for the chick tab: sorts operations into Now and Waiting, keeps the time each step was first seen, and
// keeps the latest problems. No DOM, so it can be tested on its own.
const RUNNING = new Set(['running', 'cancelling', 'pausing', 'paused']);
const KINDS = {import: 'Uploading', export: 'Exporting', copy: 'Copying', move: 'Moving', delete: 'Deleting', restore: 'Restoring', sync: 'Synchronizing', pack: 'Packing', packing: 'Packing', split: 'Splitting'};

export function createConfusionTracker({now = () => Date.now(), limit = 20} = {}) {
  const seen = new Map();
  const problems = [];
  const keyOf = op => `${op.operationId || op.id}|${op.state || op.status}|${op.stepLabel ?? op.step ?? ''}`;
  function progress(op) {
    const total = Number(op.totalBytes), done = Number(op.bytesCompleted);
    if (Number.isFinite(total) && total > 0 && Number.isFinite(done)) return Math.max(0, Math.min(100, Math.round(done / total * 100)));
    return Number.isFinite(op.progress) ? Math.max(0, Math.min(100, Math.round(op.progress))) : null;
  }
  function describe(op) {
    const key = keyOf(op);
    if (!seen.has(key)) seen.set(key, now());
    return {id: String(op.operationId || op.id), title: op.label || KINDS[op.kind || op.type] || 'Working', state: op.state || op.status,
      step: op.stepLabel || null, progress: progress(op), reachedAt: seen.get(key), waitsFor: op.waitsFor || null};
  }
  return {
    /** Sorts the current operation list. Failed operations become problems once. */
    update(operations) {
      const rows = Array.isArray(operations) ? operations : Object.values(operations || {});
      const running = [], waiting = [];
      for (const op of rows) {
        if (!op || !(op.operationId || op.id)) continue;
        const state = op.state || op.status;
        if (RUNNING.has(state)) running.push(describe(op));
        else if (state === 'queued') waiting.push(describe(op));
        else if (state === 'failed') this.report({id: `op:${op.operationId || op.id}`, title: `${op.label || KINDS[op.kind || op.type] || 'Job'} failed`, detail: String(op.error || ''), step: op.stepLabel || null});
      }
      return {running, waiting, problems: [...problems]};
    },
    /** Records one problem in plain words. The same id is kept once; the newest problem comes first. */
    report({id, title, detail = '', step = null}) {
      const key = String(id || title);
      if (problems.some(p => p.id === key)) return;
      problems.unshift({id: key, title: String(title), detail: String(detail), step, at: now()});
      problems.length = Math.min(problems.length, limit);
    },
    problems: () => [...problems],
  };
}

export const pad2 = value => String(value).padStart(2, '0');
export function clock(ms) { const d = new Date(ms); return Number.isNaN(d.getTime()) ? '' : `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; }
