import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DEFAULTS, validateSettings, createSettingsStore} from '../src/shared/local-ux/store.js';
import {SCHEDULE_FIELDS, validateSettingValues} from '../src/shared/local-ux/schedules.js';
import {COPY, SETTING_LABELS} from '../src/shared/local-ux/language.js';
import {FIELD_HELP} from '../src/shared/local-ux/settings-field-help.js';
import {APPEARANCE_ONLY_KEYS, preferenceChangeScope} from '../src/renderer/preference-scope.js';
import {PERSONALIZATION_SETTINGS} from '../src/renderer/features/personalization/settings-index.js';
import {SEGMENTED_FIELDS} from '../src/renderer/features/personalization/section-heads.js';
import {applyLook, lookOf, LOOKS} from '../src/renderer/features/shell/plain-mode.js';
import {workspaceQuickToggles} from '../src/renderer/features/shell/quick-toggles.js';

globalThis.HTMLElement ??= class {};
globalThis.CSSStyleSheet ??= class { replaceSync() {} };
globalThis.customElements ??= {items: new Map(), get(name) { return this.items.get(name); }, define(name, type) { this.items.set(name, type); }};
const {createOnboardingSession, validateProgress, LOOKS: ONBOARDING_LOOKS} = await import('../src/renderer/features/onboarding/model.js');
const {ONBOARDING_COPY} = await import('../src/renderer/features/onboarding/copy.js');

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const memory = () => { const map = new Map(); return {getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(key, String(value)), removeItem: key => map.delete(key)}; };
const fakeRoot = () => ({dataset: {}});
// Splits a selector list on its top-level commas, leaving the lists inside :is() and :not() whole.
const selectorParts = selector => { const parts = []; let depth = 0, current = ''; for (const char of selector) { if (char === '(') depth++; if (char === ')') depth--; if (char === ',' && depth === 0) { parts.push(current); current = ''; } else current += char; } parts.push(current); return parts.map(part => part.trim()).filter(Boolean); };

test('the stored look defaults to modern and accepts only modern or plain', () => {
  assert.equal(DEFAULTS.look, 'modern');
  assert.deepEqual(LOOKS, ['modern', 'plain']);
  assert.equal(validateSettings({...DEFAULTS, look: 'plain'}).look, 'plain');
  assert.equal(validateSettings({...DEFAULTS, look: 'neon'}).look, 'modern');
  assert.equal(validateSettings({...DEFAULTS, look: undefined}).look, 'modern');
});

test('plain mode persists through the settings store and survives a reload', () => {
  const storage = memory();
  const store = createSettingsStore({storage});
  store.update({look: 'plain'}, 'look changed');
  assert.equal(createSettingsStore({storage}).get().look, 'plain');
  store.reset();
  assert.equal(createSettingsStore({storage}).get().look, 'modern');
});

test('schedules can override the look like any other appearance setting', () => {
  assert.ok(SCHEDULE_FIELDS.includes('look'));
  assert.deepEqual(validateSettingValues({look: 'plain'}), {look: 'plain'});
  assert.throws(() => validateSettingValues({look: 'neon'}), /outside the supported setting range/);
});

test('the look is a labelled, documented, indexed appearance-only setting', () => {
  assert.equal(SETTING_LABELS.look, 'Look');
  assert.ok(FIELD_HELP.has('Look'));
  assert.ok(PERSONALIZATION_SETTINGS.some(row => row.tab === 'appearance' && row.label === 'Look'));
  assert.ok(SEGMENTED_FIELDS.has('Look'));
  assert.ok(APPEARANCE_ONLY_KEYS.includes('look'));
  assert.equal(preferenceChangeScope({...DEFAULTS}, {...DEFAULTS, look: 'plain'}), 'appearance');
  for (const source of ['Look', 'Modern', 'Plain', 'Plain mode', 'look changed']) assert.match(COPY[source], /[\u3400-\u9fff]/u, source);
});

test('applying the look sets the root attribute, forces glass off and restores the glass preference', () => {
  const root = fakeRoot();
  assert.equal(applyLook(root, 'plain', {glass: true}), 'plain');
  assert.equal(root.dataset.look, 'plain');
  assert.equal(root.dataset.glass, 'off');
  assert.equal(applyLook(root, 'modern', {glass: true}), 'modern');
  assert.equal('look' in root.dataset, false);
  assert.equal(root.dataset.glass, 'on');
  applyLook(root, 'modern', {glass: false});
  assert.equal(root.dataset.glass, 'off');
  assert.equal(lookOf({look: 'plain'}), 'plain');
  assert.equal(lookOf({look: 'other'}), 'modern');
  assert.equal(lookOf(null), 'modern');
});

test('the desktop app applies the look from the effective settings and offers the switch in Settings and the palette', () => {
  const app = read('src/renderer/app.js');
  assert.match(app, /import \{applyLook,lookOf\} from '\.\/features\/shell\/plain-mode\.js';/);
  assert.match(app, /applyLook\(document\.documentElement,lookOf\(effectiveLocalSettings\)/);
  assert.match(app, /listen\('look-setting', 'change'/);
  assert.match(app, /id:'settings:plain-mode'/);
  assert.match(app, /plain:\{get:\(\)=>lookOf\(effectiveLocalSettings\)==='plain',set:value=>setPlainMode\(Boolean\(value\)\)\}/);
  assert.match(app, /setPreference:\(key,value\)=>key==='look'\?setPlainMode\(value==='plain'\)/);
  const html = read('src/renderer/index.html');
  assert.match(html, /<md-switch id="look-setting" aria-label="Plain mode"><\/md-switch>/);
  const personalization = read('src/renderer/features/personalization/index.js');
  assert.match(personalization, /field\(look,'Look',state\.look,'select'/);
  assert.match(personalization, /services\.applyLook\(effective\.look\)/);
});

test('the plain stylesheet is linked last and every rule is scoped to plain mode', () => {
  const html = read('src/renderer/index.html');
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(match => match[1]);
  assert.equal(links.at(-1), 'features/shell/plain-mode.css');
  const css = read('src/renderer/features/shell/plain-mode.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const selector of css.match(/[^{}]+(?=\{)/g)) for (const part of selectorParts(selector)) assert.match(part, /^:root\[data-look=plain\]/, part);
  for (const color of ['Canvas', 'CanvasText', 'ButtonFace', 'ButtonText', 'Highlight', 'HighlightText', 'GrayText']) assert.match(css, new RegExp(`\\b${color}\\b`), color);
  for (const property of ['animation: none', 'transition: none', 'backdrop-filter: none', 'box-shadow: none', 'background-image: none', 'text-shadow: none']) assert.ok(css.includes(property), property);
  assert.match(css, /font-family: system-ui/);
  assert.match(css, /--md-sys-shape-corner-medium: 3px/);
  assert.match(css, /\[data-important-button\]::before/);
  assert.match(css, /:focus-visible \{\n {2}outline: 2px solid Highlight/);
});

test('the quick settings menu offers a live Plain mode switch', () => {
  let plain = false;
  const items = workspaceQuickToggles({doc: {getElementById: () => null, documentElement: {dataset: {}}}, plain: {get: () => plain, set: value => { plain = value; }}});
  const item = items.find(row => row.id === 'quick-plain-mode');
  assert.ok(item);
  assert.equal(item.label.en, 'Plain mode');
  assert.match(item.label.yue, /[\u3400-\u9fff]/u);
  item.control.set(true);
  assert.equal(item.control.get(), true);
  assert.equal(workspaceQuickToggles({doc: {getElementById: () => null, documentElement: {dataset: {}}}}).some(row => row.id === 'quick-plain-mode'), false);
});

test('the setup guide offers the look and applies it through the real preference path', async () => {
  assert.deepEqual(ONBOARDING_LOOKS, ['modern', 'plain']);
  const calls = [];
  const session = createOnboardingSession({storage: memory(), services: {getSnapshot: () => ({language: 'en', theme: 'system', look: 'modern', driver: {}, drive: {}}), setPreference: (key, value) => calls.push([key, value])}});
  const result = await session.chooseLook('plain');
  assert.equal(result.ok, true);
  assert.deepEqual(calls, [['look', 'plain']]);
  assert.equal(session.progress.choices.look, 'plain');
  assert.equal((await session.chooseLook('neon')).ok, false);
  assert.ok(validateProgress({version: 1, status: 'in-progress', step: 'look', done: [], skipped: [], choices: {look: 'plain'}, updatedAt: 1}));
  assert.equal(validateProgress({version: 1, status: 'in-progress', step: 'look', done: [], skipped: [], choices: {look: 'neon'}, updatedAt: 1}), null);
  for (const source of ['Look', 'Plain mode', 'Plain mode applied.', 'Modern look applied.', 'Choose Modern or Plain.']) assert.match(ONBOARDING_COPY[source], /[\u3400-\u9fff]/u, source);
  assert.match(read('src/renderer/features/onboarding/index.js'), /selectField\('look', 'Look', \[\['modern', 'Modern'\], \['plain', 'Plain mode'\]\]/);
});

test('the website has a Plain look switch that persists, applies before first paint and has a plain stylesheet section', () => {
  const foundation = read('docs/site/site-foundation.js');
  assert.match(foundation, /materialControl\('md-switch',\{id:'plain-look-switch','aria-label':'Plain look'\}/);
  assert.match(foundation, /visitorPersonalization\.store\.update\(\{look:plainSwitch\.selected\?'plain':'modern'\},'look changed'\)/);
  assert.match(foundation, /id:'setting:plain-look'/);
  const boot = read('docs/site/motion-boot.js');
  assert.match(boot, /material-file-encryptor\.visitor\.material-file-encryptor\.local-ux\.v1/);
  assert.match(boot, /root\.dataset\.look = 'plain'/);
  const css = read('docs/site/site.css');
  const start = css.indexOf(':root[data-look=plain]{');
  assert.ok(start > css.indexOf('Expressive glass'), 'the plain section follows the glass section');
  const plain = css.slice(start);
  for (const property of ['animation:none!important', 'transition:none!important', 'backdrop-filter:none!important', 'box-shadow:none!important', 'background-image:none!important', 'font-family:system-ui']) assert.ok(plain.includes(property), property);
  for (const color of ['Canvas', 'CanvasText', 'ButtonFace', 'ButtonText', 'GrayText', 'LinkText']) assert.ok(plain.includes(color), color);
  const locales = read('docs/site/locales.js');
  assert.match(locales, /'Plain look':'樸素外觀'/);
});
