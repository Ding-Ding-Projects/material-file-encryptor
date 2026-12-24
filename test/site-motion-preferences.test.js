import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

// A small stand-in document: enough of the DOM for the editor, which finds controls by data attributes when used.
const root = {dataset: {}, style: {values: {}, setProperty(name, value) { this.values[name] = value; }}, classList: {toggle() {}}};
const reducedMedia = {matches: false};
globalThis.window = {matchMedia: () => reducedMedia, addEventListener() {}};
globalThis.localStorage = {store: new Map(), getItem(key) { return this.store.get(key) ?? null; }, setItem(key, value) { this.store.set(key, String(value)); }, removeItem(key) { this.store.delete(key); }};

const toCamel = name => name.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
function parse(selector) {
 if (selector.startsWith('#')) return [{id: selector.slice(1)}];
 return [...selector.matchAll(/\[([a-z-]+)(?:(\$?=)"([^"]*)")?\]/g)].map(([, name, op, value]) => ({name, op, value}));
}
function matches(node, selector) {
 return selector.split(',').some(part => parse(part.trim()).every(rule => {
  if (rule.id) return node.id === rule.id;
  if (rule.name === 'role') return node.role !== undefined && (rule.op ? node.role === rule.value : true);
  const value = node.dataset[toCamel(rule.name)];
  if (value === undefined) return false;
  if (!rule.op) return true;
  return rule.op === '=' ? value === rule.value : value.endsWith(rule.value);
 }));
}
const nodes = [];
const node = (dataset = {}, extra = {}) => { const item = {dataset, textContent: '', hidden: false, value: '', checked: false, disabled: false, animations: [], ...extra,
 closest(selector) { return selector === '#motion-preferences' ? section : matches(this, selector) ? this : null; },
 animate(frames, options) { this.animations.push({frames, options}); }, getAnimations() { return []; }}; nodes.push(item); return item; };
const section = {querySelectorAll: selector => nodes.filter(item => matches(item, selector)), querySelector: selector => nodes.find(item => matches(item, selector)) ?? null};
const listeners = {};
globalThis.document = {documentElement: root, querySelector: selector => selector === '#motion-preferences' ? section : null, addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }};
globalThis.addEventListener = () => {};
globalThis.MutationObserver = class { observe() {} };

const motion = await import('../docs/site/modern/motion.js');
const editor = await import('../docs/site/modern/motion-preferences.js');
const pages = await import('../docs/site/modern-pages.mjs');
const {cantonese} = await import('../docs/site/locales.js');

for (const kind of motion.KINDS) {
 node({mpKind: kind, mpField: 'on'}); node({mpKind: kind, mpField: 'rate'}); node({mpKind: kind, mpField: 'ease'});
 node({mpOut: kind + '-rate'}); node({mpRow: kind}); node({mpSample: kind}); node({mpPreview: kind}); node({mpReset: kind});
}
for (const key of ['mode', 'profile', 'speed']) node({mpGlobal: key});
node({mpOut: 'speed'}); const note = node({mpReduced: ''}); const status = node({mpStatus: ''}); const resetAll = node({}, {id: 'mp-reset-all'});
const find = (field, kind) => nodes.find(item => item.dataset.mpKind === kind && item.dataset.mpField === field);
const fire = (type, target) => { for (const fn of listeners[type] || []) fn({type, target}); };

test('the site motion model covers every animated element kind, including menus, buttons and the important button', () => {
 for (const kind of ['transition', 'page', 'stagger', 'reveal', 'card', 'menu', 'popup', 'button', 'glow', 'sheen', 'toast', 'draw']) assert.ok(motion.KINDS.includes(kind), kind);
 const vars = motion.resolveVars(motion.defaultMotion());
 // The split-out kinds keep the timing their elements had before: the menu matches the old popup, the glow and sheen their loops.
 assert.equal(vars['--m-menu-dur'], '260ms');
 assert.equal(vars['--m-glow-dur'], '2600ms');
 assert.equal(vars['--m-sheen-dur'], '3600ms');
 assert.equal(vars['--m-button-press'], '0.98');
 for (const kind of motion.KINDS) assert.ok(vars[`--m-${kind}-ease`], kind);
});

test('each kind has its own speed, style and off switch, and stored values are kept inside their limits', () => {
 const state = motion.defaultMotion();
 state.kinds.glow = {...state.kinds.glow, rate: 2};
 assert.equal(motion.resolveVars(state)['--m-glow-dur'], '1300ms');
 assert.equal(motion.resolveVars({...state, speed: 2})['--m-glow-dur'], '650ms');
 state.kinds.sheen = {...state.kinds.sheen, on: false};
 assert.equal(motion.resolveVars(state)['--m-sheen-dur'], '0ms');
 assert.equal(motion.offKinds(state), 'sheen');
 const clean = motion.sanitizeKind({on: true, dur: 99999, dist: -4, ease: 'javascript:alert(1)', rate: 40}, state.kinds.page);
 assert.deepEqual(clean, {on: true, dur: motion.MAX_DURATION, dist: 0, ease: state.kinds.page.ease, rate: motion.RATE_RANGE.max});
 assert.equal(motion.sanitizeKind({}, state.kinds.page).rate, 1);
 for (const kind of motion.KINDS) assert.ok(motion.previewFrames(kind, state.kinds[kind]).length >= 2, kind);
});

test('the preferences editor applies changes live, saves them and resets one kind or all', () => {
 editor.mountMotionPreferences();
 const rate = find('rate', 'button'); rate.value = '2';
 fire('change', rate);
 assert.equal(motion.getMotion().kinds.button.rate, 2);
 assert.equal(root.style.values['--m-button-dur'], Math.round(240 / 2) + 'ms');
 assert.equal(JSON.parse(localStorage.getItem(motion.MOTION_KEY)).kinds.button.rate, 2);
 assert.equal(nodes.find(item => item.dataset.mpOut === 'button-rate').textContent, '2×');
 // Live preview: the finished change played on the kind's own sample.
 assert.equal(nodes.find(item => item.dataset.mpSample === 'button').animations.length, 1);
 const ease = find('ease', 'menu'); ease.value = 'spring'; fire('change', ease);
 assert.equal(root.style.values['--m-menu-ease'], motion.EASING.spring);
 const unsafe = find('ease', 'menu'); unsafe.value = 'url(x)'; fire('change', unsafe);
 assert.equal(motion.getMotion().kinds.menu.ease, 'spring');
 const on = find('on', 'glow'); on.checked = false; fire('change', on);
 assert.equal(root.dataset.motionOff, 'glow');
 assert.equal(find('rate', 'glow').disabled, true);
 fire('click', nodes.find(item => item.dataset.mpReset === 'glow'));
 assert.equal(motion.getMotion().kinds.glow.on, true);
 assert.equal(root.dataset.motionOff, undefined);
 fire('click', resetAll);
 assert.equal(motion.getMotion().kinds.button.rate, 1);
 assert.equal(localStorage.getItem(motion.MOTION_KEY) !== null, true);
});

test('reduced motion is respected: nothing previews and the editor says why, while choices stay saved', () => {
 reducedMedia.matches = true;
 editor.syncMotionPreferences();
 assert.equal(note.hidden, false);
 assert.match(note.textContent, /reduced motion/);
 const sample = nodes.find(item => item.dataset.mpSample === 'card');
 assert.equal(editor.previewMotionKind('card'), false);
 assert.equal(sample.animations.length, 0);
 assert.match(status.textContent, /reduced motion/);
 reducedMedia.matches = false;
 const mode = nodes.find(item => item.dataset.mpGlobal === 'mode'); mode.value = 'off'; fire('change', mode);
 assert.equal(editor.previewMotionKind('card'), false);
 assert.match(note.textContent, /off/);
 mode.value = 'full'; fire('change', mode);
 root.dataset.look = 'plain';
 assert.match(editor.stillReason()[0], /Plain look/);
 delete root.dataset.look;
 assert.equal(editor.stillReason(), null);
 assert.equal(editor.previewMotionKind('card'), true);
});

test('the dialog markup lists every kind with labelled speed, style and on controls, in English and Cantonese', () => {
 const html = pages.motionPreferencesMarkup();
 const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
 assert.equal(new Set(ids).size, ids.length);
 for (const kind of motion.KINDS) for (const field of ['on', 'rate', 'ease']) {
  assert.ok(html.includes(`id="mp-${kind}-${field}"`), kind + field);
  assert.ok(html.includes(`for="mp-${kind}-${field}"`), 'label ' + kind + field);
 }
 assert.deepEqual(pages.MOTION_PREFERENCE_KINDS.map(([id]) => id).sort(), [...motion.KINDS].sort());
 for (const name of motion.EASING_NAMES) assert.ok(html.includes(`value="${name}"`), name);
 const text = [...html.matchAll(/>([^<>]+)</g)].map(match => match[1].trim()).filter(value => value && !/^\d|×$/.test(value));
 for (const value of new Set(text)) assert.ok(Object.hasOwn(cantonese, value), 'Cantonese for ' + value);
});

test('every page template gets the editor inside its preferences dialog, and the site build adds it', async () => {
 const home = await fs.readFile('docs/site/index.html', 'utf8');
 const page = pages.injectMotionPreferences(home);
 const dialog = page.match(/<dialog id="preferences-dialog"[\s\S]*?<\/dialog>/)[0];
 assert.ok(dialog.includes('id="motion-preferences"'));
 assert.ok(dialog.includes('id="vocabulary-status"'));
 assert.equal(pages.injectMotionPreferences(page), page);
 const build = await fs.readFile('scripts/build-site.mjs', 'utf8');
 assert.equal(build.match(/injectMotionPreferences\(/g).length, 2);
 assert.match(await fs.readFile('docs/site/modern/entry.js', 'utf8'), /mountMotionPreferences/);
});

test('the important button glow and sheen, menus and buttons read the editor values and stop when turned off', async () => {
 const site = await fs.readFile('docs/site/site.css', 'utf8'), css = await fs.readFile('docs/site/css/motion.css', 'utf8'), boot = await fs.readFile('docs/site/motion-boot.js', 'utf8');
 assert.match(site, /site-glow var\(--m-glow-dur,2\.6s\) var\(--m-glow-ease,ease-in-out\)/);
 assert.match(site, /site-sheen var\(--m-sheen-dur,3\.6s\) var\(--m-sheen-ease,ease-in-out\)/);
 assert.match(css, /\.popup\.is-open\{animation:menu-pop var\(--m-menu-dur\)/);
 assert.match(css, /scale\(var\(--m-button-press\)\)/);
 for (const kind of ['menu', 'popup', 'button', 'glow', 'sheen']) assert.ok(css.includes(`data-motion-off~="${kind}"`), kind);
 assert.match(boot, /root\.dataset\.motionOff = off\.join/);
 assert.match(site, /:root\[data-look=plain\] \*[^{]*\{animation:none!important;transition:none!important/);
});
