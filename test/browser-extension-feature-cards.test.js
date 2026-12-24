// The browser extension's clean-up reminder, "Update coming soon", quick entries and greyed-out control explainer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {extensionDocument, memoryStorage, loadExtensionFeatures} from './helpers/extension-feature-dom.js';
import {STORAGE_KEY} from '../src/renderer/features/clean-mess-reminder/reminder.js';
import {REMINDER_TITLE, REMINDER_REASON} from '../src/renderer/features/clean-mess-reminder/copy.js';
import {COMING_COPY} from '../src/renderer/features/update-coming-soon/copy.js';

const HOUR = 3_600_000;
const read = name => fs.readFile(new URL('../browser-extension/' + name, import.meta.url), 'utf8');

test('the extension reuses the desktop reminder rule and wording through its local bundle', async () => {
  const entry = await fs.readFile(new URL('../scripts/browser-extension-features-entry.js', import.meta.url), 'utf8');
  for (const source of ['clean-mess-reminder/reminder.js', 'clean-mess-reminder/copy.js', 'update-coming-soon/model.js', 'update-coming-soon/copy.js', 'shell/disabled-explainer.js', 'settings-quick-add/copy.js']) assert.ok(entry.includes(source), source);
  const build = await fs.readFile(new URL('../scripts/build-browser-extension.mjs', import.meta.url), 'utf8');
  assert.ok(build.includes("'vendor/features.js'"));
  for (const name of ['feature-cards.js', 'feature-cards.css', 'feature-text.js', 'feature-icons.js', 'clean-mess.js', 'coming-soon.js', 'quick-add.js', 'disabled-reasons.js']) assert.ok(build.includes(`'${name}'`), name);
  for (const page of ['popup.html', 'options.html']) { const html = await read(page); assert.match(html, /<script type="module" src="feature-cards.js"><\/script>/); assert.match(html, /href="feature-cards.css"/); }
  const manifest = JSON.parse(await read('manifest.json'));
  assert.deepEqual(manifest.permissions, ['contextMenus', 'nativeMessaging', 'storage'], 'no new permission');
  assert.equal(manifest.host_permissions, undefined);
});

test('the reminder shows at most once per 3 hours across pages sharing storage, and obeys quiet hours', async t => {
  const {load} = await loadExtensionFeatures(t);
  const {mountCleanMess} = await load('clean-mess.js');
  let now = Date.UTC(2026, 11, 24, 12);
  const storage = memoryStorage({[STORAGE_KEY]: JSON.stringify({version: 1, enabled: true, intervalHours: 3, startedAt: now - 4 * HOUR, lastShownAt: null})});
  const noTimer = () => ({unref() {}});
  const first = extensionDocument(), second = extensionDocument();
  const a = mountCleanMess({doc: first, storage, clock: () => now, setTimer: noTimer, clearTimer() {}});
  const b = mountCleanMess({doc: second, storage, clock: () => now, setTimer: noTimer, clearTimer() {}});
  assert.equal(a.reminder.tick().shown, true);
  assert.equal(b.reminder.tick().shown, false, 'a second window at the same moment shows nothing');
  const card = first.querySelector('.clean-mess-toast');
  assert.equal(card.getAttribute('role'), 'status'); assert.equal(card.getAttribute('aria-live'), 'polite');
  assert.match(card.textContent, new RegExp(REMINDER_TITLE.replace('?', '\\?')));
  assert.ok(card.textContent.includes(REMINDER_REASON), 'the reason is said in full with the desktop wording');
  assert.equal(first.activeElement, null, 'the card never takes focus');
  now += 2 * HOUR; assert.equal(a.reminder.tick().reason, 'not-due');
  // Quiet hours from the extension's own setting skip the reminder instead of saving it up.
  now += 2 * HOUR;
  const hour = new Date(now).getHours();
  storage.setItem('mfe-extension-sound-v1', JSON.stringify({version: 1, enabled: true, volume: 60, quietEnabled: true, quietStart: hour, quietEnd: (hour + 2) % 24}));
  const quiet = a.reminder.tick();
  assert.equal(quiet.shown, false); assert.equal(quiet.reason, 'quiet');
  storage.setItem('mfe-extension-sound-v1', JSON.stringify({version: 1, enabled: true, volume: 60, quietEnabled: false, quietStart: 22, quietEnd: 7}));
  now += 1 * HOUR; assert.equal(a.reminder.tick().reason, 'not-due', 'a skipped reminder is not saved up');
});

test('Remind me in 3 hours postpones, Turn off stops it and offers the quick entry right there', async t => {
  const {load} = await loadExtensionFeatures(t);
  const {mountCleanMess} = await load('clean-mess.js');
  const {createQuickAdd} = await load('quick-add.js');
  let now = Date.UTC(2026, 11, 24, 12);
  const storage = memoryStorage({[STORAGE_KEY]: JSON.stringify({version: 1, enabled: true, intervalHours: 3, startedAt: now - 4 * HOUR, lastShownAt: null})});
  const doc = extensionDocument(); const settingsHost = doc.make('section', {id: 'panel-personalization'});
  let clean = null;
  const quickAdd = createQuickAdd({doc, writers: {'cleanMess.enabled': value => clean.reminder.update({enabled: value})}, readCurrent: () => clean.reminder.state.enabled});
  clean = mountCleanMess({doc, storage, clock: () => now, setTimer: () => ({unref() {}}), clearTimer() {}, quickAdd, settingsHost});
  assert.ok(doc.getElementById('clean-mess-settings'), 'the settings row is in Personalization');
  assert.ok(doc.getElementById('clean-mess-settings').textContent.includes(REMINDER_REASON));
  clean.reminder.tick();
  doc.querySelector('.clean-mess-toast md-text-button[data-action="clean-mess:later"]').click();
  assert.equal(doc.querySelector('.clean-mess-toast'), null);
  now += 2.5 * HOUR; assert.equal(clean.reminder.tick().shown, false);
  now += 0.6 * HOUR; assert.equal(clean.reminder.tick().shown, true);
  doc.querySelector('.clean-mess-toast md-text-button[data-action="clean-mess:off"]').click();
  assert.equal(clean.reminder.state.enabled, false);
  const toast = doc.querySelector('.clean-mess-toast');
  assert.ok(toast.textContent.includes('The reminder was turned off. You can turn it on again in Settings.'));
  const entry = toast.querySelector('.quick-add');
  assert.ok(entry, 'the quick entry sits in the message');
  const control = entry.querySelector('md-switch'); control.selected = true;
  entry.querySelector('md-filled-tonal-button').click();
  assert.equal(clean.reminder.state.enabled, true, 'the quick entry writes the same stored value as the settings row');
  assert.match(entry.textContent, /Saved\./);
});

test('every extension pointer either carries a quick entry with a writer or is exempt with a reason', async t => {
  const {load} = await loadExtensionFeatures(t);
  const {EXTENSION_POINTERS, EXTENSION_SETTING_ROWS, createQuickAdd} = await load('quick-add.js');
  const sources = (await Promise.all(['options.js', 'popup.js', 'sound-settings.js', 'clean-mess.js', 'feature-cards.js'].map(read))).join('\n');
  const cards = await read('feature-cards.js');
  for (const pointer of EXTENSION_POINTERS) {
    assert.ok(sources.includes(pointer.message), 'the pointer message exists: ' + pointer.id);
    if (pointer.exempt) { assert.ok(pointer.exempt.length > 40, pointer.id); continue; }
    assert.ok(EXTENSION_SETTING_ROWS[pointer.settingKey], 'writes a settings row key: ' + pointer.id);
    assert.ok(cards.includes(`'${pointer.settingKey}':`), 'has a writer: ' + pointer.id);
  }
  const doc = extensionDocument(); let saved = null;
  const quick = createQuickAdd({doc, writers: {'sound.volume': value => { const n = Number(value); if (!Number.isInteger(n) || n < 1) return {ok: false, reason: 'invalid-value'}; saved = n; return {ok: true}; }}, readCurrent: () => 0});
  const built = quick.build('sound-muted');
  built.control.value = 'abc'; built.save(); assert.match(built.element.textContent, /not valid/); assert.equal(saved, null);
  built.control.value = '40'; built.save(); assert.equal(saved, 40);
  assert.equal(quick.build('popup-unpaired'), null, 'an exempt pointer creates nothing');
});

const RUNS = now => ({workflow_runs: [
  {id: 901, name: 'Windows release delivery', status: 'in_progress', created_at: new Date(now - 14 * 60e3).toISOString(), run_started_at: new Date(now - 14 * 60e3).toISOString(), run_number: 812, html_url: 'https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/901', head_sha: 'b'.repeat(40), head_commit: {message: 'Head commit\n\nbody'}},
  {id: 900, name: 'Windows release delivery', status: 'completed', conclusion: 'success', created_at: new Date(now - 200 * 60e3).toISOString(), run_started_at: new Date(now - 200 * 60e3).toISOString(), updated_at: new Date(now - 170 * 60e3).toISOString(), run_number: 811, head_sha: 'a'.repeat(40)},
  {id: 899, name: 'Another workflow', status: 'in_progress', created_at: new Date(now).toISOString()}]});
const JOBS = {jobs: [{id: 1, name: 'windows', status: 'in_progress', steps: [{number: 1, name: 'Set up job', status: 'completed', conclusion: 'success'}, {number: 2, name: 'Build desktop', status: 'completed', conclusion: 'success'}, {number: 3, name: 'Package installer', status: 'in_progress'}, {number: 4, name: 'Publish release', status: 'queued'}]}]};
const fakeFetch = (now, calls) => async url => {
  calls.push(url);
  const body = url.includes('/jobs') ? JOBS : url.includes('/compare/') ? {commits: [{commit: {message: 'Add the progress card\n\nmore'}}, {commit: {message: 'Fix a typo'}}]} : RUNS(now);
  return {ok: true, status: 200, text: async () => JSON.stringify(body)};
};

test('Update coming soon reads only the public build record on api.github.com and shows build, stages, times, estimate and contents', async t => {
  const {load} = await loadExtensionFeatures(t);
  const {readComing, mountComingSoon, BUILD_API} = await load('coming-soon.js');
  assert.equal(BUILD_API, 'https://api.github.com/repos/Ding-Ding-Projects/material-file-encryptor');
  const now = Date.UTC(2026, 11, 24, 12), calls = [];
  const {record, memory} = await readComing({fetch: fakeFetch(now, calls), clock: () => now, currentSourceCommit: 'a'.repeat(40)});
  assert.ok(calls.every(url => url.startsWith(BUILD_API + '/')), 'every read goes to the host the extension already reads');
  assert.equal(record.state, 'building'); assert.equal(record.runNumber, 812);
  assert.deepEqual(record.stages.map(stage => stage.state), ['done', 'running', 'waiting'], 'Set up job is hidden like the desktop');
  assert.deepEqual(record.contents, ['Add the progress card', 'Fix a typo']);
  assert.ok(record.estimate.remainingMs > 0 && record.estimate.basedOn === 1);
  assert.equal(memory.runId, 901);

  const doc = extensionDocument(), host = doc.make('section', {id: 'coming-soon'}), storage = memoryStorage();
  const timers = {set: () => ({unref() {}}), clear() {}};
  const card = mountComingSoon({doc, host, storage, fetch: fakeFetch(now, []), clock: () => now, provenance: {sourceCommit: 'a'.repeat(40), sourceModified: false}, setTimer: timers.set, clearTimer: timers.clear});
  assert.match(host.textContent, /not been checked/, 'nothing is read until the person asks');
  await card.check();
  const text = host.textContent;
  for (const expected of [COMING_COPY.comingTitle[0], 'Build #812', 'Package installer', 'Running', 'Waiting', 'Done', 'Add the progress card', 'This is an estimate, not a promise', 'Job logs and the live console are not shown here']) assert.ok(text.includes(expected), expected);
  assert.equal(host.querySelectorAll('li.stage').length, 3);
  assert.equal(host.querySelector('#coming-open').getAttribute('href'), 'https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/901');
});

test('the popup card stays hidden unless a build is being made, and a rate limit is said plainly', async t => {
  const {load} = await loadExtensionFeatures(t);
  const {mountComingSoon, CACHE_KEY} = await load('coming-soon.js');
  const now = Date.UTC(2026, 11, 24, 12), timers = {setTimer: () => ({unref() {}}), clearTimer() {}};
  const storage = memoryStorage({[CACHE_KEY]: JSON.stringify({at: now, record: {state: 'none'}})});
  const doc = extensionDocument(), host = doc.make('section');
  mountComingSoon({doc, host, storage, clock: () => now, compact: true, ...timers});
  assert.equal(host.hidden, true);
  const limited = extensionDocument(), full = limited.make('section');
  const card = mountComingSoon({doc: limited, host: full, storage: memoryStorage(), fetch: async () => ({ok: false, status: 403, text: async () => ''}), clock: () => now, ...timers});
  await card.check();
  assert.ok(full.textContent.includes(COMING_COPY.comingRateLimited[0]));
});

test('greyed-out controls explain every current reason, tick steps off live and close when the control turns on', async t => {
  const {load} = await loadExtensionFeatures(t);
  const {installExtensionExplainer, extensionReasons} = await load('disabled-reasons.js');
  const doc = extensionDocument();
  doc.make('span', {id: 'pair-chip', 'data-state': 'unpaired'});
  const pair = doc.make('md-filled-button', {id: 'pair', text: 'Pair browser'});
  const disconnect = doc.make('md-outlined-button', {id: 'disconnect', text: 'Disconnect', disabled: ''});
  doc.documentElement.setAttribute('data-paired', 'false');
  const explainer = installExtensionExplainer({doc, storage: memoryStorage(), page: 'popup'});
  assert.equal(disconnect.getAttribute('tabindex'), '0', 'a greyed-out control is reachable with Tab');
  assert.equal(pair.getAttribute('tabindex'), null);
  disconnect.focus();
  const card = doc.getElementById('disabled-explainer');
  assert.equal(card.hidden, false, 'keyboard focus opens the card');
  assert.ok(card.classList.contains('feature-glass'));
  assert.match(card.textContent, /not paired/);
  assert.match(card.textContent, /Open and unlock the installed desktop application/);
  const steps = card.querySelectorAll('.disabled-explainer-step');
  assert.equal(steps[1].getAttribute('data-done'), 'false');
  assert.ok(card.querySelector('md-filled-tonal-button'), 'a step offers the action that turns the control on');
  // The page now reports the browser as paired: the step ticks off, and the provider reports nothing once enabled.
  doc.documentElement.setAttribute('data-paired', 'true');
  explainer.open(disconnect);
  assert.equal(doc.getElementById('disabled-explainer').querySelectorAll('.disabled-explainer-step').length, 0);
  disconnect.disabled = false;
  assert.equal(disconnect.getAttribute('tabindex'), null, 'the extra Tab stop goes away when the control turns on');
  // Every disabled control id the pages set has a provider.
  const providers = extensionReasons(doc).map(([selector]) => selector).join(',');
  const sources = (await Promise.all(['options.js', 'popup.js', 'sound-settings.js'].map(read))).join('\n') + await read('options.html');
  const ids = new Set([...sources.matchAll(/\$\('([a-z0-9-]+)'\)\.disabled=/g), ...sources.matchAll(/<md-[a-z-]+ id="([a-z0-9-]+)"[^>]* disabled/g), ...sources.matchAll(/\$\('(sound-[a-z-]+)'\)\.disabled =/g)].map(match => match[1]));
  for (const id of ids) {
    const element = doc.createElement('md-outlined-button'); element.id = id; doc.body.append(element);
    assert.ok(extensionReasons(doc).some(([selector]) => element.matches(selector)), 'reason provider for #' + id + ' (' + providers.length + ')');
  }
});

test('a touch held on a greyed-out control opens the explainer', async t => {
  const {load} = await loadExtensionFeatures(t);
  const {installExtensionExplainer} = await load('disabled-reasons.js');
  const doc = extensionDocument();
  const button = doc.make('md-outlined-button', {id: 'history-clear', text: 'Clear', disabled: ''});
  installExtensionExplainer({doc, storage: memoryStorage(), page: 'options', holdMs: 500});
  for (const fn of doc.listeners.pointerdown) fn({type: 'pointerdown', pointerType: 'touch', clientX: 10, clientY: 10, target: button});
  const hold = doc.timers.find(timer => timer.ms === 500);
  assert.ok(hold, 'a half-second hold is timed'); hold.fn();
  assert.match(doc.getElementById('disabled-explainer').textContent, /no recent setting changes/);
});
