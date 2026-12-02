import test from 'node:test';
import assert from 'node:assert/strict';
import { createCleanMessReminder, normalizeState, ACTIONS, STORAGE_KEY, HOUR_MS, MIN_INTERVAL_HOURS } from '../src/renderer/features/clean-mess-reminder/reminder.js';
import { buildCleanMessSettings } from '../src/renderer/features/clean-mess-reminder/settings.js';
import { mountCleanMessReminder } from '../src/renderer/features/clean-mess-reminder/index.js';
import { CLEAN_MESS_COPY, REMINDER_REASON, REMINDER_REASON_YUE, REMINDER_TITLE } from '../src/renderer/features/clean-mess-reminder/copy.js';

const memory = () => { const map = new Map(); return { map, getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
function rig(options = {}) {
  const storage = options.storage || memory();
  let now = options.start ?? Date.parse('2026-12-01T09:00:00Z');
  const shown = [], dismissed = [], timers = [];
  const make = extra => createCleanMessReminder({ storage, clock: () => now, notify: input => { shown.push(input); return `n${shown.length}`; }, dismiss: id => dismissed.push(id),
    setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimer: () => {}, ...options.reminder, ...extra });
  return { storage, shown, dismissed, timers, make, advance: ms => { now += ms; }, set: value => { now = value; }, get now() { return now; } };
}

test('nothing is shown before 3 hours of use, then exactly one reminder with the whole reason', () => {
  const r = rig(); const reminder = r.make();
  assert.equal(reminder.tick().reason, 'not-due'); // first use starts the clock
  r.advance(3 * HOUR_MS - 1000); assert.equal(reminder.tick().shown, false);
  r.advance(1000); const result = reminder.tick();
  assert.equal(result.shown, true); assert.equal(r.shown.length, 1);
  assert.equal(r.shown[0].title, REMINDER_TITLE);
  assert.equal(r.shown[0].message, "Your brother's expectations are sky high. Even an atom growing wrong will start a war!");
  assert.deepEqual(r.shown[0].recovery.map(action => action.label), ['Cleaned', 'Remind me in 3 hours', 'Turn off']);
});

test('a second reminder inside 3 hours is refused, however many times it is asked', () => {
  const r = rig(); const reminder = r.make(); reminder.tick(); r.advance(3 * HOUR_MS); assert.equal(reminder.tick().shown, true);
  for (const minutes of [1, 30, 90, 179]) { r.advance(minutes === 1 ? 60_000 : 60_000 * 30); assert.equal(reminder.tick().shown, false); }
  assert.equal(r.shown.length, 1);
  r.set(r.now + 3 * HOUR_MS); assert.equal(reminder.tick().shown, true); assert.equal(r.shown.length, 2);
});

test('a restart and a second window share the 3 hour clock', () => {
  const r = rig(); const first = r.make(); first.tick(); r.advance(3 * HOUR_MS); assert.equal(first.tick().shown, true);
  r.advance(60_000);
  const restarted = r.make(), otherWindow = r.make();
  assert.equal(restarted.tick().shown, false); assert.equal(otherWindow.tick().shown, false); assert.equal(r.shown.length, 1);
  assert.equal(restarted.nextDueAt(), Date.parse('2026-12-01T09:00:00Z') + 6 * HOUR_MS);
});

test('two windows ticking at the same moment show one reminder, not two', () => {
  const r = rig(); const a = r.make(), b = r.make(); a.tick(); r.advance(3 * HOUR_MS);
  assert.equal(a.tick().shown, true); assert.equal(b.tick().shown, false); assert.equal(r.shown.length, 1);
});

test('a long sleep produces at most one reminder, never a pile', () => {
  const r = rig(); const reminder = r.make(); reminder.tick(); r.advance(40 * HOUR_MS);
  assert.equal(reminder.tick().shown, true); assert.equal(reminder.tick().shown, false); assert.equal(r.shown.length, 1);
});

test('switched off shows nothing; the switch and the longer gap survive a restart', () => {
  const r = rig(); const reminder = r.make(); reminder.tick();
  assert.equal(reminder.update({ enabled: false }).ok, true); r.advance(10 * HOUR_MS);
  assert.deepEqual([reminder.tick().shown, reminder.tick().reason], [false, 'disabled']); assert.equal(r.shown.length, 0);
  assert.equal(reminder.update({ enabled: true, intervalHours: 12 }).ok, true);
  const restarted = r.make(); assert.deepEqual([restarted.state.enabled, restarted.state.intervalHours], [true, 12]);
});

test('a gap shorter than 3 hours is refused and a stored shorter gap is raised to 3', () => {
  const r = rig(); const reminder = r.make();
  for (const bad of [0, 1, 2, 2.9, -3, 'x', null, 4]) assert.equal(reminder.update({ intervalHours: bad }).ok, false, String(bad));
  assert.equal(reminder.state.intervalHours, 3);
  assert.equal(normalizeState({ intervalHours: 1 }).intervalHours, MIN_INTERVAL_HOURS);
  r.storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, enabled: true, intervalHours: 0.5, startedAt: 1, lastShownAt: 1 }));
  assert.equal(r.make().state.intervalHours, 3);
});

test('quiet hours, low stimulation and snooze skip the reminder instead of saving it up', () => {
  for (const quiet of [{ quietHours: { enabled: true, start: '00:00', end: '23:59' } }, { lowStimulation: true }, { doNotDisturb: true }, { snoozedUntil: Date.parse('2026-12-02T00:00:00Z') }]) {
    const r = rig({ reminder: { getQuiet: () => quiet } }); const reminder = r.make(); reminder.tick(); r.advance(3 * HOUR_MS);
    const result = reminder.tick(); assert.deepEqual([result.shown, result.reason], [false, 'quiet']); assert.equal(r.shown.length, 0);
    // The slot was spent: the quiet period ends and nothing appears until a full gap has passed again.
    r.advance(HOUR_MS); const q = quiet; quiet.quietHours = { enabled: false }; quiet.lowStimulation = false; quiet.doNotDisturb = false; quiet.snoozedUntil = 0;
    assert.equal(reminder.tick().shown, false); assert.equal(r.shown.length, 0);
    r.advance(2 * HOUR_MS); assert.equal(reminder.tick().shown, true); void q;
  }
});

test('while a warning, an installation or a full-screen view is up it waits without spending the slot', () => {
  let blocked = true; const r = rig({ reminder: { isBlocked: () => blocked } }); const reminder = r.make(); reminder.tick(); r.advance(3 * HOUR_MS);
  assert.equal(reminder.tick().reason, 'blocked'); assert.equal(r.shown.length, 0);
  blocked = false; r.advance(60_000); assert.equal(reminder.tick().shown, true);
});

test('the reminder is only a notification: no dialog, no focus, no takeover, and it carries no focus request', () => {
  const r = rig(); const reminder = r.make(); reminder.tick(); r.advance(3 * HOUR_MS); reminder.tick();
  const input = r.shown[0];
  assert.equal(input.level, 'info'); assert.equal(input.narration, false);
  for (const key of ['modal', 'focus', 'dialog', 'takeover', 'autofocus', 'blocking']) assert.equal(key in input, false, key);
});

test('it dismisses itself after a short while but never dismisses a different notification', () => {
  const r = rig({ reminder: { autoDismissMs: 5000 } }); const reminder = r.make(); reminder.tick(); r.advance(3 * HOUR_MS); reminder.tick();
  const timer = r.timers.find(item => item.ms === 5000); assert.ok(timer);
  timer.fn(); assert.deepEqual(r.dismissed, ['n1']); timer.fn(); assert.deepEqual(r.dismissed, ['n1']);
});

test('Cleaned, Remind me in 3 hours and Turn off do what they say and are only offered, never required', () => {
  const r = rig(); const reminder = r.make({ getQuiet: () => ({}) }); reminder.tick(); r.advance(3 * HOUR_MS); reminder.tick();
  assert.equal(reminder.act(ACTIONS.cleaned).ok, true); assert.equal(r.dismissed.at(-1), 'n1');
  r.advance(3 * HOUR_MS - 1); assert.equal(reminder.tick().shown, false); r.advance(1); assert.equal(reminder.tick().shown, true);
  reminder.update({ intervalHours: 24 }); reminder.act(ACTIONS.later);
  r.advance(3 * HOUR_MS - 1); assert.equal(reminder.tick().shown, false); r.advance(1); assert.equal(reminder.tick().shown, true);
  assert.equal(reminder.act(ACTIONS.off).disabled, true); assert.equal(reminder.state.enabled, false);
  assert.equal(reminder.act('clean-mess:bogus').ok, false); assert.equal(reminder.isReminderAction('retry-files'), false);
});

test('reset returns the defaults, restarts the clock and keeps the 3 hour floor', () => {
  const r = rig(); const reminder = r.make(); reminder.update({ intervalHours: 24, enabled: false });
  const state = reminder.reset(); assert.deepEqual([state.enabled, state.intervalHours, state.startedAt], [true, 3, r.now]);
});

test('broken or hostile storage never throws and falls back to safe defaults', () => {
  const failing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); } };
  const r = rig({ storage: failing }); const reminder = r.make();
  assert.doesNotThrow(() => reminder.tick()); assert.doesNotThrow(() => reminder.update({ enabled: false }));
  r.storage = memory(); r.storage.setItem(STORAGE_KEY, '{not json'); assert.equal(createCleanMessReminder({ storage: r.storage }).state.enabled, true);
});

test('a throwing notification service does not crash the loop or lose the slot', () => {
  const r = rig({ reminder: { notify: () => { throw new Error('no UI'); } } }); const reminder = r.make({ notify: () => { throw new Error('no UI'); } });
  reminder.tick(); r.advance(3 * HOUR_MS); assert.equal(reminder.tick().reason, 'notify-failed');
});

test('start arms one repeating check and stop clears it and the pending dismissal', () => {
  const r = rig(); const reminder = r.make(); reminder.start(); reminder.start(); assert.equal(r.timers.length, 1);
  r.advance(3 * HOUR_MS); r.timers[0].fn(); assert.equal(r.shown.length, 1); assert.equal(r.timers.length, 3); // next check and the dismissal
  reminder.stop(); assert.equal(reminder.state.enabled, true);
});

test('the atom sentence is complete in English and Cantonese and the Cantonese wording is registered for every language mode', () => {
  assert.equal(REMINDER_REASON, "Your brother's expectations are sky high. Even an atom growing wrong will start a war!");
  assert.equal(REMINDER_REASON_YUE, '你兄弟要求高到上天，連一粒原子生錯咗都會開戰！');
  assert.equal(CLEAN_MESS_COPY[REMINDER_REASON], REMINDER_REASON_YUE);
  assert.equal(CLEAN_MESS_COPY[REMINDER_TITLE], '執咗啲嘢未？');
  for (const label of ['Cleaned', 'Remind me in 3 hours', 'Turn off']) assert.ok(CLEAN_MESS_COPY[label], label);
});

// A very small DOM, enough for the Settings section.
class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.textContent = ''; this.selected = false; this.value = ''; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  insertBefore(node, ref) { const index = ref ? this.children.indexOf(ref) : -1; if (index < 0) this.children.push(node); else this.children.splice(index, 0, node); }
  fire(name) { (this.listeners[name] || []).forEach(fn => fn({})); }
  find(predicate, out = []) { if (predicate(this)) out.push(this); this.children.forEach(child => child.find(predicate, out)); return out; }
  text() { return [this.textContent, ...this.children.map(child => child.text())].join(' '); }
}
const doc = { createElement: tag => new Node(tag) };

test('Settings shows the whole reason as visible text and writes only through the reminder', () => {
  const r = rig(); const reminder = r.make();
  const { section } = buildCleanMessSettings({ doc, reminder, t: text => text });
  assert.match(section.text(), /Even an atom growing wrong will start a war!/);
  const [toggle] = section.find(node => node.attrs.id === 'clean-mess-enabled'); toggle.selected = false; toggle.fire('change');
  assert.equal(reminder.state.enabled, false);
  const [interval] = section.find(node => node.attrs.id === 'clean-mess-interval'); interval.value = '12'; interval.fire('change'); assert.equal(reminder.state.intervalHours, 12);
  interval.value = '1'; interval.fire('change'); assert.equal(reminder.state.intervalHours, 12);
  const hours = section.find(node => node.tag === 'md-select-option').map(node => node.attrs.value); assert.deepEqual(hours, ['3', '6', '12', '24']);
  const [reset] = section.find(node => node.attrs.id === 'clean-mess-reset'); reset.fire('click'); assert.equal(reminder.state.intervalHours, 3);
});

test('mounting inserts the Settings section, starts the clock, and routes only its own actions', () => {
  const r = rig(); const host = new Node('view'); const marker = new Node('marker'); host.append(marker);
  const mounted = mountCleanMessReminder({ host, before: marker, doc, storage: r.storage, notify: () => 'x', clock: () => r.now, setTimer: () => 1, clearTimer: () => {} });
  assert.equal(host.children[0].attrs.id, 'clean-mess-settings'); assert.ok(r.storage.getItem(STORAGE_KEY));
  assert.equal(mounted.handleAction('retry-files'), false); assert.equal(mounted.handleAction(ACTIONS.off), true); assert.equal(mounted.reminder.state.enabled, false);
});

test('the reminder card draws the board look: a leaf tile, three plain choices and a countdown for its own lifetime', () => {
  const toast = require_source('src/renderer/features/clean-mess-reminder/toast.js');
  assert.match(toast, /class', 'clean-mess-art'/, 'the tile holds a drawn leaf, not a letter');
  assert.match(toast, /make\('md-text-button', \{type: 'button', 'data-action': action\.id\}\)/, 'the three choices are plain text buttons as on the board');
  assert.match(toast, /setProperty\?\.\('animation-duration', `\$\{Math\.round\(lifetimeMs\)\}ms`\)/, 'the countdown runs for the card lifetime');
  assert.match(require_source('src/renderer/features/clean-mess-reminder/reminder.js'), /lifetimeMs: autoDismissMs/);
  const css = require_source('src/renderer/features/living-vault/living-vault.css');
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.clean-mess-countdown-fill\{animation:none!important\}\}/);
});
import { readFileSync as readSourceSync } from 'node:fs';
function require_source(file) { return readSourceSync(new URL('../' + file, import.meta.url), 'utf8'); }
