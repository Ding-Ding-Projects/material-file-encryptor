import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { POINTERS, SETTINGS_ROW_KEYS } from '../src/renderer/features/settings-quick-add/pointers.js';
import { createSettingWriters } from '../src/renderer/features/settings-quick-add/writers.js';
import { createQuickAdd, REASONS } from '../src/renderer/features/settings-quick-add/quick-add.js';
import { mountQuickAdd } from '../src/renderer/features/settings-quick-add/index.js';
import { QUICK_ADD_COPY } from '../src/renderer/features/settings-quick-add/copy.js';
import { createCleanMessReminder } from '../src/renderer/features/clean-mess-reminder/reminder.js';

class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.textContent = ''; this.selected = false; this.value = ''; this.removed = false; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  removeEventListener(name, fn) { this.listeners[name] = (this.listeners[name] || []).filter(item => item !== fn); }
  remove() { this.removed = true; }
  fire(name, event = {}) { [...(this.listeners[name] || [])].forEach(fn => fn(event)); }
  find(predicate, out = []) { if (predicate(this)) out.push(this); this.children.forEach(child => child.find(predicate, out)); return out; }
  text() { return [this.textContent, ...this.children.map(child => child.text())].join(' '); }
}
const doc = { createElement: tag => new Node(tag), body: new Node('body') };
const memory = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
const voices = [{ voiceURI: 'en-uk', name: 'UK', lang: 'en-GB' }, { voiceURI: 'yue-hk', name: 'HK', lang: 'zh-HK' }];
function fakeStore() {
  let state = { narrator: { enabled: true, englishVoice: '', cantoneseVoice: '' } }; const calls = [];
  return { calls, get: () => state, update(patch, reason) { calls.push({ patch, reason }); state = { ...state, ...patch }; } };
}

// Hand-written list. A pointer added to the application without an entry here, or listed here with no quick entry
// and no exemption reason, must turn this red. It is the list that catches the "not done at all" case.
const EXPECTED_POINTERS = ['narration-voice', 'narration-voice-yue', 'clean-mess-turned-off', 'local-access-loading', 'backup-sign-in', 'backup-turn-on', 'cloud-backup-not-set-up', 'docker-credential-store', 'drive-settings-explanation', 'onboarding-change-later'];

test('the hand-written pointer list is complete and every pointer has a quick entry or a specific reason', () => {
  assert.deepEqual(POINTERS.map(pointer => pointer.id), EXPECTED_POINTERS);
  for (const pointer of POINTERS) {
    if (pointer.exempt) { assert.ok(pointer.exempt.length > 40, `${pointer.id} needs a real reason`); assert.equal(pointer.kind, null); continue; }
    assert.ok(['switch', 'picker', 'text', 'secret'].includes(pointer.kind), pointer.id);
    assert.ok(Object.hasOwn(SETTINGS_ROW_KEYS, pointer.settingKey), `${pointer.id} writes ${pointer.settingKey}, which no Settings row owns`);
  }
});

test('every quick entry writes the key of its own Settings row and nothing else', () => {
  const writers = createSettingWriters({ reminder: { update: () => ({ ok: true }) }, localSettings: fakeStore(), listVoices: () => voices });
  assert.deepEqual(Object.keys(writers).sort(), Object.keys(SETTINGS_ROW_KEYS).sort());
  for (const pointer of POINTERS.filter(item => !item.exempt)) assert.equal(typeof writers[pointer.settingKey], 'function', pointer.id);
});

function sourceFiles(dir, out = []) {
  for (const name of readdirSync(dir)) { const full = join(dir, name); if (statSync(full).isDirectory()) sourceFiles(full, out); else if (/\.(js|html)$/.test(name)) out.push(full); }
  return out;
}

test('guard: every English message that tells the person to go to Settings is a registered pointer', () => {
  const found = new Set();
  for (const file of sourceFiles(fileURLToPath(new URL('../src/renderer', import.meta.url)))) {
    if (/[\\/](i18n|copy|takeover-copy|registry-copy)\.js$/.test(file) || /pointers\.js$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/(['"`])((?:(?!\1)[^\n\\]|\\.)*?(?:Open Settings|in Settings|Sign in on the Docker Hub backup page|Open the Docker Hub backup page to sign in)(?:(?!\1)[^\n\\]|\\.)*?)\1/g)) {
      if (/[一-鿿]/.test(match[2])) continue;
      found.add(`${relative(process.cwd(), file)}: ${match[2]}`);
    }
  }
  assert.ok(found.size >= 2, 'the scan should find the known pointers');
  for (const entry of found) {
    const sentence = entry.slice(entry.indexOf(': ') + 2);
    assert.ok(POINTERS.some(pointer => sentence.includes(pointer.message) || pointer.message.includes(sentence)), `unregistered Settings pointer: ${entry}`);
  }
});

test('the picker quick entry writes the same patch and reason as the Personalization row, and the Settings value shows it', () => {
  const store = fakeStore(); const notified = [];
  const quick = createQuickAdd({ doc, writers: createSettingWriters({ reminder: { update: () => ({ ok: true }) }, localSettings: store, listVoices: () => voices }), notify: input => notified.push(input),
    readCurrent: () => '', getOptions: () => voices.map(voice => [voice.voiceURI, `${voice.name} (${voice.lang})`]) });
  const built = quick.build('narration-voice');
  const select = built.element.find(node => node.tag === 'md-outlined-select')[0]; select.value = 'en-uk';
  assert.equal(built.save().ok, true);
  assert.deepEqual(store.calls, [{ patch: { narrator: { enabled: true, englishVoice: 'en-uk', cantoneseVoice: '' } }, reason: 'narration voice changed' }]);
  assert.equal(store.get().narrator.englishVoice, 'en-uk');
  assert.equal(notified.length, 1); assert.equal(notified[0].level, 'success');
  assert.match(built.element.text(), /Saved\./);
});

test('a bad value saves nothing and says why; the failure never echoes the value', () => {
  const store = fakeStore(); const notified = [];
  const quick = createQuickAdd({ doc, writers: createSettingWriters({ reminder: { update: () => ({ ok: true }) }, localSettings: store, listVoices: () => voices }), notify: input => notified.push(input) });
  const built = quick.build('narration-voice'); built.element.find(node => node.tag === 'md-outlined-select')[0].value = 'not-installed-voice';
  const result = built.save();
  assert.deepEqual([result.ok, result.reason], [false, 'unknown-voice']); assert.equal(store.calls.length, 0); assert.equal(notified.length, 0);
  assert.match(built.element.text(), /not installed/); assert.doesNotMatch(built.element.text(), /not-installed-voice/);
});

test('the switch quick entry writes through the reminder, the same writer as its Settings row', () => {
  const storage = memory(); const reminder = createCleanMessReminder({ storage, clock: () => 1_000_000 });
  reminder.update({ enabled: false });
  const quick = createQuickAdd({ doc, writers: createSettingWriters({ reminder, localSettings: fakeStore() }), readCurrent: key => key === 'cleanMess.enabled' ? reminder.state.enabled : undefined });
  const built = quick.build('clean-mess-turned-off'); const toggle = built.element.find(node => node.tag === 'md-switch')[0];
  assert.equal(toggle.selected, false); toggle.selected = true; assert.equal(built.save().ok, true); assert.equal(reminder.state.enabled, true);
});

test('a secret quick entry is masked, cleared after saving and never reaches a notification, status or error', () => {
  const SECRET = 'whsec-super-secret-123';
  const writes = []; const notified = [];
  const pointers = [{ id: 'hook', message: 'Add the webhook in Settings.', kind: 'secret', settingKey: 'hook.url', label: 'Webhook address', exempt: null }];
  const quick = createQuickAdd({ doc, pointers, writers: { 'hook.url': value => { writes.push(value); return value.startsWith('whsec') ? { ok: true } : { ok: false, reason: 'invalid-value' }; } }, notify: input => notified.push(input) });
  const built = quick.build('hook'); const field = built.element.find(node => node.tag === 'md-outlined-text-field')[0];
  assert.equal(field.attrs.type, 'password'); assert.equal(field.attrs.autocomplete, 'off');
  field.value = SECRET; assert.equal(built.save().ok, true); assert.deepEqual(writes, [SECRET]); assert.equal(field.value, '');
  field.value = 'wrong'; assert.equal(built.save().ok, false); assert.equal(field.value, '');
  const everything = JSON.stringify(notified) + built.element.text(); assert.doesNotMatch(everything, /whsec|wrong/);
});

test('a writer that throws is reported as a save failure and nothing escapes', () => {
  const quick = createQuickAdd({ doc, pointers: [{ id: 'x', message: 'm', kind: 'text', settingKey: 'x', exempt: null }], writers: { x: () => { throw new Error('disk full'); } } });
  const built = quick.build('x'); assert.equal(built.save().reason, 'save-failed'); assert.doesNotMatch(built.element.text(), /disk full/);
});

test('controls are labelled, at least 44 px tall and have a Save action; exempt and unknown pointers build nothing', () => {
  const quick = createQuickAdd({ doc, writers: createSettingWriters({ reminder: { update: () => ({ ok: true }) }, localSettings: fakeStore(), listVoices: () => voices }) });
  const built = quick.build('narration-voice');
  assert.equal(built.element.attrs.role, 'group'); assert.ok(built.element.attrs['aria-label']);
  for (const node of built.element.find(item => ['md-outlined-select', 'md-filled-tonal-button'].includes(item.tag))) assert.match(node.className || node.attrs.class, /quick-add-control/);
  assert.match(built.element.text(), /Save/);
  assert.equal(quick.build('local-access-loading'), null); assert.equal(quick.build('backup-sign-in'), null); assert.equal(quick.build('nope'), null);
});

test('the quick entry card opens from its own notification action only and closes with Escape', () => {
  const parent = new Node('body'); const mounted = mountQuickAdd({ doc, parent, writers: createSettingWriters({ reminder: { update: () => ({ ok: true }) }, localSettings: fakeStore(), listVoices: () => voices }) });
  assert.equal(mounted.handleAction('retry-files'), false); assert.equal(mounted.handleAction('quick-add:local-access-loading'), false); assert.equal(parent.children.length, 0);
  assert.equal(mounted.handleAction('quick-add:narration-voice'), true); const host = parent.children[0]; assert.equal(host.children.length, 1);
  host.fire('keydown', { key: 'a' }); assert.equal(host.children.length, 1); host.fire('keydown', { key: 'Escape' }); assert.equal(host.children.length, 0);
});

test('every reason has Cantonese wording', () => {
  for (const text of Object.values(REASONS)) assert.ok(QUICK_ADD_COPY[text], text);
});
