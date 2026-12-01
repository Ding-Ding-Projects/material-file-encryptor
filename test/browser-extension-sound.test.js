import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { soundKey, soundDefaults, validateSound, readSound, applySound, inQuietHours, createSoundService, CUES, CUE_NAMES } from '../browser-extension/sound-effects.js';
import { installSoundSettings } from '../browser-extension/sound-settings.js';

const memory = (initial = {}) => { const data = { ...initial }; return { getItem: key => (key in data ? data[key] : null), setItem: (key, value) => { data[key] = String(value); }, data }; };
const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
const fakeContext = () => {
  const context = { started: [], currentTime: 0, destination: {}, resume: () => Promise.resolve(), createGain: () => ({ gain: param(), connect() {} }),
    createOscillator: () => { const node = { frequency: { value: 0 }, type: '', connect() {}, start(at) { context.started.push({ f: node.frequency.value, at }); }, stop() {} }; return node; } };
  return context;
};
const build = (storage = memory(), { hour = 12, time = { now: 0 }, context = fakeContext(), createContext } = {}) =>
  ({ context, time, service: createSoundService({ storage, createContext: createContext || (() => context), now: () => new Date(2026, 11, 1, hour), clock: () => time.now }) });

test('a cue plays through the one service with the cue frequencies', () => {
  const { service, context } = build();
  assert.equal(service.play('success'), 'played');
  assert.deepEqual(context.started.map(tone => tone.f), CUES.success.map(tone => tone.f));
});

test('every cue name has tones and an unknown cue is refused without throwing', () => {
  assert.deepEqual([...CUE_NAMES].sort(), ['notice', 'refused', 'saved', 'success']);
  const { service, context } = build();
  assert.equal(service.play('explosion'), 'unknown');
  assert.equal(service.play('toString'), 'unknown');
  assert.equal(context.started.length, 0);
});

test('the switch turns every cue off and a change applies at once', () => {
  const storage = memory();
  const { service, context } = build(storage);
  applySound(storage, readSound(storage).value, { enabled: false });
  assert.equal(service.play('success'), 'off');
  assert.equal(context.started.length, 0);
  applySound(storage, readSound(storage).value, { enabled: true });
  assert.equal(service.play('success'), 'played');
});

test('volume 0 is muted and the gain follows the volume', () => {
  const storage = memory();
  applySound(storage, soundDefaults, { volume: 0 });
  assert.equal(build(storage).service.play('saved'), 'muted');
  const peaks = [];
  const loud = fakeContext();
  loud.createGain = () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime: (value) => peaks.push(value), exponentialRampToValueAtTime() {} }, connect() {} });
  applySound(storage, soundDefaults, { volume: 100 });
  build(storage, { context: loud }).service.play('saved');
  applySound(storage, soundDefaults, { volume: 50 });
  build(storage, { context: loud }).service.play('saved');
  assert.ok(peaks[0] > peaks[1] && peaks[1] > 0);
});

test('quiet hours wrap midnight and an equal start and end means no quiet window', () => {
  const settings = { ...soundDefaults, quietEnabled: true, quietStart: 22, quietEnd: 7 };
  assert.equal(inQuietHours(settings, new Date(2026, 11, 1, 23)), true);
  assert.equal(inQuietHours(settings, new Date(2026, 11, 1, 6)), true);
  assert.equal(inQuietHours(settings, new Date(2026, 11, 1, 7)), false);
  assert.equal(inQuietHours(settings, new Date(2026, 11, 1, 12)), false);
  assert.equal(inQuietHours({ ...settings, quietStart: 9, quietEnd: 9 }, new Date(2026, 11, 1, 9)), false);
  assert.equal(inQuietHours({ ...settings, quietEnabled: false }, new Date(2026, 11, 1, 23)), false);
  const storage = memory();
  applySound(storage, soundDefaults, { quietEnabled: true });
  assert.equal(build(storage, { hour: 23 }).service.play('success'), 'quiet');
});

test('a second cue while one is still playing is skipped, then plays after it ends', () => {
  const { service, context, time } = build();
  assert.equal(service.play('success'), 'played');
  time.now = 50;
  assert.equal(service.play('success'), 'overlap');
  assert.equal(context.started.length, CUES.success.length);
  time.now = 2000;
  assert.equal(service.play('refused'), 'played');
});

test('unavailable audio never throws and is retried on the next cue', () => {
  let attempts = 0;
  const { service, time } = build(memory(), { createContext: () => { attempts += 1; if (attempts === 1) throw new Error('no device'); return fakeContext(); } });
  assert.equal(service.play('success'), 'unavailable');
  time.now = 5000;
  assert.equal(service.play('success'), 'played');
  const broken = fakeContext();
  broken.createOscillator = () => { throw new Error('refused by the platform'); };
  assert.equal(build(memory(), { context: broken }).service.play('success'), 'unavailable');
});

test('unreadable or tampered settings fall back to defaults and are reported', () => {
  for (const raw of ['{', '[]', JSON.stringify({ ...soundDefaults, volume: 101 }), JSON.stringify({ ...soundDefaults, extra: 1 }), 'x'.repeat(600)]) {
    const result = readSound(memory({ [soundKey]: raw }));
    assert.equal(result.state, 'unavailable');
    assert.deepEqual(result.value, soundDefaults);
  }
  assert.throws(() => validateSound({ ...soundDefaults, quietStart: 24 }));
  assert.equal(readSound({ getItem() { throw new Error('blocked'); } }).state, 'unavailable');
});

test('a write failure still applies the change and says so', () => {
  const blocked = { getItem: () => null, setItem() { throw new Error('quota'); } };
  const result = applySound(blocked, soundDefaults, { enabled: false });
  assert.equal(result.state, 'write-failed');
  assert.equal(result.value.enabled, false);
});

const element = () => { const listeners = {}; return { attrs: {}, textContent: '', value: 0, selected: false, disabled: false, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(type, fn) { listeners[type] = fn; }, fire(type) { listeners[type]?.(); } }; };
const settingsDoc = () => { const nodes = {}; return { nodes, getElementById: id => (nodes[id] ||= element()) }; };

test('the settings controls save immediately, persist across a reload and show text results', () => {
  const storage = memory(), doc = settingsDoc(), time = { now: 0 }, context = fakeContext();
  const service = createSoundService({ storage, createContext: () => context, now: () => new Date(2026, 11, 1, 12), clock: () => time.now });
  const controls = installSoundSettings({ doc, storage, service });
  doc.nodes['sound-volume'].value = 25; doc.nodes['sound-volume'].fire('change');
  assert.equal(readSound(storage).value.volume, 25);
  assert.equal(doc.nodes['sound-volume-value'].textContent, '25%');
  doc.nodes['sound-enabled'].selected = false; doc.nodes['sound-enabled'].fire('change');
  assert.equal(readSound(storage).value.enabled, false);
  assert.equal(doc.nodes['sound-test'].disabled, true);
  assert.equal(doc.nodes['sound-volume'].disabled, true);
  const reopened = settingsDoc();
  installSoundSettings({ doc: reopened, storage, service, language: () => 'yue' });
  assert.equal(reopened.nodes['sound-enabled'].selected, false);
  assert.equal(reopened.nodes['sound-heading'].textContent, '音效');
  assert.equal(controls.current().volume, 25);
});

test('the test button reports what happened as text, including when sound is blocked by quiet hours', () => {
  const storage = memory(), doc = settingsDoc(), time = { now: 0 };
  const service = createSoundService({ storage, createContext: fakeContext, now: () => new Date(2026, 11, 1, 23), clock: () => time.now });
  installSoundSettings({ doc, storage, service });
  doc.nodes['sound-test'].fire('click');
  assert.match(doc.nodes['sound-status'].textContent, /Test sound played/);
  applySound(storage, soundDefaults, { quietEnabled: true });
  installSoundSettings({ doc, storage, service });
  time.now = 9999;
  doc.nodes['sound-test'].fire('click');
  assert.match(doc.nodes['sound-status'].textContent, /Quiet hours are active/);
});

test('options and popup are wired to the one service with the right cues, and the build ships the new modules', async () => {
  const [options, popup, build, html] = await Promise.all(['browser-extension/options.js', 'browser-extension/popup-wording.js', 'scripts/build-browser-extension.mjs', 'browser-extension/options.html'].map(path => fs.readFile(path, 'utf8')));
  assert.match(options, /browserSoundService\(storage\)/);
  assert.match(options, /sound\.play\('saved'\)/);
  assert.match(options, /sound\.play\('refused'\)/);
  assert.match(options, /cues:\{applied:\(\)=>sound\.play\('success'\),refused:\(\)=>sound\.play\('refused'\)\}/);
  assert.match(popup, /cues:\{applied:\(\)=>sound\.play\('success'\)/);
  for (const file of ['sound-effects.js', 'sound-settings.js', 'activity-chart.js']) assert.ok(build.includes(`'${file}'`), file);
  for (const id of ['sound-enabled', 'sound-volume', 'sound-quiet', 'sound-quiet-start', 'sound-quiet-end', 'sound-test', 'sound-status', 'activity-chart-host']) assert.ok(html.includes(`id="${id}"`), id);
});
