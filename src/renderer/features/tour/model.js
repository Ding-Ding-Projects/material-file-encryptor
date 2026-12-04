/**
 * Take a tour: the state rules, with no page access. A tour is a list of steps; each step names the live element it
 * explains. The session moves Back, Next and Skip this step, closes without blocking anything, and remembers where it
 * stopped so it resumes there. Progress is saved per tour in local storage; a damaged record starts that tour fresh.
 */
export const TOUR_STORAGE_KEY = 'mfe.tour.v1';
const STATUSES = Object.freeze(['new', 'running', 'closed', 'finished']);
const MAX_BYTES = 16384;
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9:._-]{0,63}$/i.test(id);

/** Checks a tour definition and returns a frozen copy. Throws on an unusable one, so a broken tour never ships quietly. */
export function defineTour(tour) {
  if (!tour || !validId(tour.id)) throw new TypeError('A tour needs an id.');
  if (!Array.isArray(tour.steps) || !tour.steps.length) throw new TypeError(`Tour ${tour.id} has no steps.`);
  const ids = new Set();
  const steps = tour.steps.map(step => {
    if (!step || !validId(step.id) || ids.has(step.id)) throw new TypeError(`Tour ${tour.id} has a missing or repeated step id.`);
    if (typeof step.target !== 'string' || !step.target.trim()) throw new TypeError(`Step ${step.id} names no element.`);
    if (!step.title?.en || !step.title?.yue || !step.body?.en || !step.body?.yue) throw new TypeError(`Step ${step.id} needs English and Cantonese text.`);
    ids.add(step.id);
    return Object.freeze({...step});
  });
  if (!tour.title?.en || !tour.title?.yue) throw new TypeError(`Tour ${tour.id} needs English and Cantonese titles.`);
  return Object.freeze({...tour, steps: Object.freeze(steps)});
}

export function validateProgress(value) {
  const out = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [id, row] of Object.entries(value.tours ?? {})) {
    if (!validId(id) || !row || typeof row !== 'object') continue;
    const status = STATUSES.includes(row.status) ? row.status : 'new';
    const index = Number.isInteger(row.index) && row.index >= 0 && row.index < 200 ? row.index : 0;
    const skipped = Array.isArray(row.skipped) ? [...new Set(row.skipped.filter(validId))].slice(0, 200) : [];
    out[id] = {status, index, skipped};
  }
  return out;
}

export function readTourProgress(storage) {
  try {
    const raw = storage?.getItem(TOUR_STORAGE_KEY);
    if (!raw || raw.length > MAX_BYTES) return {tours: {}, offered: false};
    const value = JSON.parse(raw);
    return {tours: validateProgress(value), offered: value?.offered === true};
  } catch { return {tours: {}, offered: false}; }
}

export function writeTourProgress(storage, progress) {
  try { storage?.setItem(TOUR_STORAGE_KEY, JSON.stringify({version: 1, offered: progress.offered === true, tours: validateProgress(progress)})); return true; }
  catch { return false; }
}

/**
 * One running tour.
 *   tour      a definition from defineTour
 *   storage   Web Storage shape; optional
 *   locate    (step) => {state: 'ready'} | {state: 'missing', reveal?: {label}}  (from the page layer)
 * The session never throws on a missing element: the step is shown as missing and offers its reveal action.
 */
export function createTourSession({tour, storage = null, locate = () => ({state: 'ready'})} = {}) {
  const definition = tour?.steps && Object.isFrozen(tour) ? tour : defineTour(tour);
  const listeners = new Set();
  let saved = readTourProgress(storage);
  const row = () => saved.tours[definition.id] ?? {status: 'new', index: 0, skipped: []};
  const total = definition.steps.length;
  const save = patch => {
    saved = {...saved, tours: {...saved.tours, [definition.id]: {...row(), ...patch}}};
    writeTourProgress(storage, saved);
    for (const listener of [...listeners]) listener(api.snapshot());
  };
  const clamp = index => Math.max(0, Math.min(total - 1, index));
  const api = {
    tour: definition,
    get total() { return total; },
    get index() { return clamp(row().index); },
    get status() { return row().status; },
    get step() { return definition.steps[api.index]; },
    /** Whether a stopped tour has a place to resume from. */
    get resumable() { return row().status === 'closed' && row().index > 0; },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    snapshot() {
      const step = api.step, where = api.status === 'running' ? locate(step) : {state: 'ready'};
      return {tourId: definition.id, stepId: step.id, number: api.index + 1, total, status: api.status, first: api.index === 0, last: api.index === total - 1, target: where.state, reveal: where.reveal ?? null, skipped: [...row().skipped]};
    },
    /** Starts from the saved place, or from the first step when the tour is new or finished. */
    start({fromStart = false} = {}) {
      const resume = !fromStart && row().status === 'closed' ? row().index : 0;
      save({status: 'running', index: clamp(resume), ...(resume ? {} : {skipped: []})});
      return api.snapshot();
    },
    next() {
      if (api.status !== 'running') return api.snapshot();
      if (api.index === total - 1) { save({status: 'finished', index: 0}); return api.snapshot(); }
      save({index: api.index + 1}); return api.snapshot();
    },
    back() { if (api.status === 'running' && api.index > 0) save({index: api.index - 1}); return api.snapshot(); },
    /** Records the step as skipped and moves on. */
    skip() {
      if (api.status !== 'running') return api.snapshot();
      const skipped = [...new Set([...row().skipped, api.step.id])];
      if (api.index === total - 1) { save({status: 'finished', index: 0, skipped}); return api.snapshot(); }
      save({index: api.index + 1, skipped}); return api.snapshot();
    },
    goTo(stepId) { const at = definition.steps.findIndex(step => step.id === stepId); if (at >= 0 && api.status === 'running') save({index: at}); return api.snapshot(); },
    /** Stops without losing the place. */
    close() { if (api.status === 'running') save({status: 'closed'}); return api.snapshot(); }
  };
  return api;
}

/** Whether the tour should be offered now: never during or before the first-run guide, and only once. */
export function shouldOfferTour({progress, onboardingStatus, school = false, busy = false} = {}) {
  if (school || busy || progress?.offered) return false;
  if (!['finished', 'dismissed'].includes(onboardingStatus)) return false;
  return !Object.values(progress?.tours ?? {}).some(row => row.status !== 'new');
}

export function markOffered(storage) { const progress = readTourProgress(storage); progress.offered = true; return writeTourProgress(storage, progress); }

/** Picks the card's side: the side with the most room around the target, kept inside the viewport. */
export function placeCard(target, card, viewport, gap = 12) {
  const room = {bottom: viewport.height - target.bottom, top: target.top, right: viewport.width - target.right, left: target.left};
  const side = ['bottom', 'top', 'right', 'left'].find(name => room[name] >= (name === 'bottom' || name === 'top' ? card.height : card.width) + gap) ?? 'bottom';
  let top = side === 'bottom' ? target.bottom + gap : side === 'top' ? target.top - card.height - gap : target.top + target.height / 2 - card.height / 2;
  let left = side === 'right' ? target.right + gap : side === 'left' ? target.left - card.width - gap : target.left + target.width / 2 - card.width / 2;
  top = Math.max(8, Math.min(viewport.height - card.height - 8, top));
  left = Math.max(8, Math.min(viewport.width - card.width - 8, left));
  return {side, top: Math.round(top), left: Math.round(left)};
}
