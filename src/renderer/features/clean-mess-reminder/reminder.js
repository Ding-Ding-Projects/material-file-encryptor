// The "Did you clean the mess yet?" reminder: at most one every 3 hours, kept across restarts and across windows, never a
// dialog, never focus, skipped (not saved up) in quiet hours, and removable in Settings. It only decides when to ask the
// existing notification service to show a small notification; it draws nothing itself.
import { inQuietHours } from '../../../shared/surface/action-sounds.js';
import { REMINDER_REASON, REMINDER_TITLE } from './copy.js';

export const STORAGE_KEY = 'mfe.clean-mess-reminder.v1';
export const MIN_INTERVAL_HOURS = 3;
export const INTERVAL_OPTIONS = Object.freeze([3, 6, 12, 24]);
export const HOUR_MS = 3_600_000;
export const ACTIONS = Object.freeze({ cleaned: 'clean-mess:cleaned', later: 'clean-mess:later', off: 'clean-mess:off', on: 'clean-mess:on' });
export const DEFAULT_STATE = Object.freeze({ version: 1, enabled: true, intervalHours: MIN_INTERVAL_HOURS, startedAt: null, lastShownAt: null });

const instant = value => (Number.isFinite(value) && value > 0 ? value : null);

/** Clamps untrusted stored data. A stored gap shorter than 3 hours is raised to 3 hours, never honoured. */
export function normalizeState(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const hours = Number(source.intervalHours);
  return { version: 1, enabled: source.enabled !== false, intervalHours: Number.isFinite(hours) ? Math.max(MIN_INTERVAL_HOURS, Math.min(24 * 7, Math.round(hours))) : MIN_INTERVAL_HOURS,
    startedAt: instant(source.startedAt), lastShownAt: instant(source.lastShownAt) };
}

export function createCleanMessReminder({
  storage = globalThis.localStorage, clock = () => Date.now(), notify = () => null, dismiss = () => {},
  getQuiet = () => ({}), isBlocked = () => false, setTimer = (fn, ms) => globalThis.setTimeout(fn, ms), clearTimer = id => globalThis.clearTimeout(id),
  checkEveryMs = 60_000, autoDismissMs = 60_000,
} = {}) {
  let timer = null, dismissTimer = null, shownId = null, started = false;

  const read = () => { try { return normalizeState(JSON.parse(storage?.getItem(STORAGE_KEY) || 'null')); } catch { return normalizeState(null); } };
  const write = state => { try { storage?.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* the choice still applies until restart */ } return state; };
  const patch = changes => write({ ...read(), ...changes });
  const dueAt = state => (state.lastShownAt ?? state.startedAt) === null ? null : (state.lastShownAt ?? state.startedAt) + state.intervalHours * HOUR_MS;

  function quietNow(now) {
    const q = getQuiet() || {};
    return inQuietHours(q.quietHours, new Date(now)) || q.lowStimulation === true || q.doNotDisturb === true || (Number(q.snoozedUntil) > now);
  }
  const clearShown = () => { if (dismissTimer !== null) clearTimer(dismissTimer); dismissTimer = null; shownId = null; };

  /** Decides once. Returns what happened so tests and Settings can say why nothing appeared. */
  function tick() {
    const now = clock();
    let state = read();
    if (!state.enabled) return { shown: false, reason: 'disabled' };
    if (state.startedAt === null) { state = patch({ startedAt: now }); return { shown: false, reason: 'not-due', dueAt: dueAt(state) }; }
    const due = dueAt(state);
    if (now < due) return { shown: false, reason: 'not-due', dueAt: due };
    if (isBlocked() === true) return { shown: false, reason: 'blocked', dueAt: due };
    if (quietNow(now)) { patch({ lastShownAt: now }); return { shown: false, reason: 'quiet', dueAt: now + state.intervalHours * HOUR_MS }; }
    // Claim the slot first and re-read it, so a second window that ticked at the same moment shows nothing.
    patch({ lastShownAt: now });
    const claimed = read();
    if (claimed.lastShownAt !== now) return { shown: false, reason: 'claimed-elsewhere' };
    let id = null;
    try {
      id = notify({ title: REMINDER_TITLE, message: REMINDER_REASON, level: 'info', narration: false, lifetimeMs: autoDismissMs,
        recovery: [{ id: ACTIONS.cleaned, label: 'Cleaned' }, { id: ACTIONS.later, label: 'Remind me in 3 hours' }, { id: ACTIONS.off, label: 'Turn off' }] });
    } catch { return { shown: false, reason: 'notify-failed' }; }
    clearShown();
    if (id !== null && id !== undefined) { shownId = id; dismissTimer = setTimer(() => { const current = shownId; clearShown(); if (current !== null) dismiss(current); }, autoDismissMs); dismissTimer?.unref?.(); }
    return { shown: true, reason: 'shown', id, dueAt: now + state.intervalHours * HOUR_MS };
  }

  function loop() { timer = setTimer(() => { timer = null; try { tick(); } finally { if (started) loop(); } }, checkEveryMs); timer?.unref?.(); }

  function act(id) {
    const now = clock(), current = read();
    const gone = shownId; clearShown(); if (gone !== null) dismiss(gone);
    if (id === ACTIONS.cleaned) { patch({ lastShownAt: now }); return { ok: true }; }
    if (id === ACTIONS.later) { patch({ lastShownAt: now - current.intervalHours * HOUR_MS + MIN_INTERVAL_HOURS * HOUR_MS }); return { ok: true }; }
    if (id === ACTIONS.off) { patch({ enabled: false }); return { ok: true, disabled: true }; }
    if (id === ACTIONS.on) { patch({ enabled: true, lastShownAt: now }); return { ok: true, enabled: true }; }
    return { ok: false, reason: 'unknown-action' };
  }

  return {
    get state() { return read(); },
    tick, act,
    isReminderAction: id => Object.values(ACTIONS).includes(id),
    nextDueAt: () => { const state = read(); return state.enabled ? dueAt(state) : null; },
    /** The one writer for the switch and the interval. Shared by the Settings row and any quick entry. */
    update(changes = {}) {
      const next = {};
      if ('enabled' in changes) { if (typeof changes.enabled !== 'boolean') return { ok: false, reason: 'invalid-enabled' }; next.enabled = changes.enabled; }
      if ('intervalHours' in changes) {
        const hours = Number(changes.intervalHours);
        if (!INTERVAL_OPTIONS.includes(hours)) return { ok: false, reason: 'interval-too-short' };
        next.intervalHours = hours;
      }
      patch(next); return { ok: true, state: read() };
    },
    reset() { clearShown(); write({ ...DEFAULT_STATE, startedAt: clock() }); return read(); },
    start() { if (started) return; started = true; if (read().startedAt === null && read().enabled) patch({ startedAt: clock() }); loop(); },
    stop() { started = false; if (timer !== null) clearTimer(timer); timer = null; clearShown(); },
  };
}
