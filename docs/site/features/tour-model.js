// The pure state of a guided "Take a tour": which step is showing, Back / Skip this step / Next / close, steps whose
// element is not on the page, and the saved place so a visitor can resume. It has no DOM, so it is unit tested directly.

export const TOUR_STORAGE_KEY = 'mfe.site.tour.v1';

function readAll(storage) {
  try { const value = JSON.parse(storage?.getItem(TOUR_STORAGE_KEY) || 'null'); return value && typeof value === 'object' && value.version === 1 ? value : {version: 1, tours: {}, offered: false}; }
  catch { return {version: 1, tours: {}, offered: false}; }
}
function writeAll(storage, value) { try { storage?.setItem(TOUR_STORAGE_KEY, JSON.stringify(value)); return true; } catch { return false; } }

/** Saved progress for one tour: {index, completed, closedAt}. */
export function savedProgress(storage, tourId) {
  const record = readAll(storage).tours[tourId];
  return record && Number.isInteger(record.index) ? {index: record.index, completed: record.completed === true} : null;
}

/** True once the first-visit offer has been shown, so it is offered once and never nags. */
export function tourOffered(storage) { return readAll(storage).offered === true; }
export function markTourOffered(storage) { const all = readAll(storage); all.offered = true; return writeAll(storage, all); }

/**
 * Creates the model. `isAvailable(step)` says whether the step's element is on the page right now; unavailable steps
 * are passed over in the direction of travel and counted, never shown pointing at nothing.
 */
export function createTourModel({tourId, steps, storage, isAvailable = () => true, clock = () => Date.now()}) {
  if (!tourId || !Array.isArray(steps) || !steps.length) throw new Error('A tour needs an id and at least one step.');
  let index = -1, open = false, missed = new Set();
  const save = patch => { const all = readAll(storage); all.tours[tourId] = {...(all.tours[tourId] || {}), ...patch}; writeAll(storage, all); };

  function settle(from, direction) {
    let at = from;
    while (at >= 0 && at < steps.length && !isAvailable(steps[at])) { missed.add(steps[at].id); at += direction; }
    return at;
  }
  function finish(completed) {
    open = false;
    save({index: completed ? 0 : Math.max(0, index), completed, closedAt: clock()});
    const result = {open: false, completed, index};
    index = -1;
    return result;
  }
  const view = () => open ? {open, index, step: steps[index], number: index + 1, total: steps.length, first: index === 0 || settleBackwardEmpty(), last: isLast(), missed: [...missed]} : {open: false, missed: [...missed]};
  const settleBackwardEmpty = () => { for (let at = index - 1; at >= 0; at--) if (isAvailable(steps[at])) return false; return true; };
  const isLast = () => { for (let at = index + 1; at < steps.length; at++) if (isAvailable(steps[at])) return false; return true; };

  return {
    get steps() { return steps; },
    /** Starts at the first step, or at the saved place when `resume` is true and the tour was left part way. */
    start({resume = false} = {}) {
      missed = new Set();
      const saved = savedProgress(storage, tourId);
      const from = resume && saved && !saved.completed ? Math.min(saved.index, steps.length - 1) : 0;
      let at = settle(from, 1);
      if (at >= steps.length) at = settle(from - 1, -1);
      if (at < 0 || at >= steps.length) { open = false; return {open: false, empty: true, missed: [...missed]}; }
      index = at; open = true; save({index, completed: false});
      return view();
    },
    next() {
      if (!open) return view();
      const at = settle(index + 1, 1);
      if (at >= steps.length) return finish(true);
      index = at; save({index}); return view();
    },
    back() {
      if (!open) return view();
      const at = settle(index - 1, -1);
      if (at < 0) return view();
      index = at; save({index}); return view();
    },
    /** Skip this step: the step is passed over and remembered as skipped; the tour moves on. */
    skip() {
      if (!open) return view();
      missed.add(steps[index].id);
      return this.next();
    },
    close() { return open ? finish(false) : view(); },
    /** Re-checks the current step after the page changed; moves on when its element went away. */
    revalidate() {
      if (!open || isAvailable(steps[index])) return view();
      missed.add(steps[index].id);
      return this.next();
    },
    get state() { return view(); },
    canResume() { const saved = savedProgress(storage, tourId); return Boolean(saved && !saved.completed && saved.index > 0); },
  };
}
