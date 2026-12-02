import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDocument, findAll, memoryStorage} from './helpers/onboarding-dom.js';

globalThis.HTMLElement ??= class {};
globalThis.CSSStyleSheet ??= class { replaceSync() {} };
globalThis.customElements ??= {items: new Map(), get(name) { return this.items.get(name); }, define(name, type) { this.items.set(name, type); }};

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/renderer/features/shell/board-dialogs.css');
const overlays = await import('../src/shared/surface/overlay-styles.js');
const {createOnboardingSession} = await import('../src/renderer/features/onboarding/model.js');
const {mountOnboarding} = await import('../src/renderer/features/onboarding/index.js');

test('the dialog and setup guide sheet loads before the clear layout sheet', () => {
  const links = [...read('src/renderer/index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]);
  const board = links.indexOf('features/shell/board-dialogs.css');
  assert.ok(board > 0);
  assert.equal(links[board + 1], 'features/shell/clear-layout.css');
});

test('no board sheet sets an inline style or a literal easing curve', () => {
  for (const [name, text] of [['board-dialogs.css', css], ...Object.entries(overlays).map(([key, value]) => [key, value])]) {
    assert.doesNotMatch(text, /cubic-bezier\(/, name);
    assert.doesNotMatch(text, /style="/, name);
  }
});

test('every overlay sheet has a still state for motion off, reduced motion and low stimulation', () => {
  for (const [name, text] of Object.entries(overlays)) {
    if (!/animation/.test(text)) continue;
    assert.match(text, /data-motion=off/, name);
    assert.match(text, /data-motion=reduced/, name);
    assert.match(text, /data-low-stimulation=true/, name);
  }
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /data-low-stimulation=true/);
});

test('every hover or focus rule in the board sheet has a transition on the same element', () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(match => [match[1].trim(), match[2]]);
  const hovered = rules.filter(([selector]) => /:hover|:focus-visible/.test(selector));
  assert.ok(hovered.length > 0);
  for (const [selector] of hovered) {
    const base = selector.replace(/:hover|:focus-visible/g, '').trim();
    assert.ok(rules.some(([other, body]) => /transition/.test(body) && other.split(',').some(part => part.trim() === base.trim() || base.startsWith(part.trim()))), `no transition for ${selector}`);
  }
});

test('the palette, catalog, notification centre, tab groups and builder each take their own sheet', () => {
  for (const key of ['paletteCss', 'catalogCss', 'notificationsCss', 'groupsCss', 'builderCss']) assert.ok(overlays[key].length > 200, key);
  const wiring = {'command-palette.js': 'paletteCss', 'new-tab-catalog.js': 'catalogCss', 'notification-center.js': 'notificationsCss', 'group-manager.js': 'groupsCss', 'search.js': 'boardBuilderCss'};
  for (const [file, name] of Object.entries(wiring)) assert.match(read('src/shared/surface/' + file), new RegExp(name), file);
});

test('the builder sheet puts the expression on the left and the tools on the right, then stacks when narrow', () => {
  assert.match(overlays.builderCss, /\.builder>\.stack\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.1fr\)/);
  assert.match(overlays.builderCss, /@media\(max-width:820px\)/);
});

test('notification entries carry their level so the stripe follows it', () => {
  assert.match(read('src/shared/surface/notification-center.js'), /'data-level':n\.level/);
  for (const level of ['success', 'info', 'warning', 'error']) assert.match(overlays.notificationsCss, new RegExp(`data-level=${level}`));
});

const cls = node => node.className || node.attributes?.class || (node.getAttribute ? node.getAttribute('class') : '') || '';

function mount() {
  const document = createDocument();
  const host = document.createElement('div');
  const model = createOnboardingSession({storage: memoryStorage(), services: {getSnapshot: () => ({language: 'en', theme: 'system', driver: {}, drive: {}}), setPreference() {}, refreshStatus: async () => {}, serverRuntime: async () => ({}), installDriver: async () => {}, openDriveDialog: async () => {}, confirmReplace: async () => true, openHome() {}}, now: () => 1000});
  const view = mountOnboarding(host, {session: model, translate: value => value, getDefaults: () => ({})});
  return {document, host, model, view};
}

test('the setup guide is a step rail beside one main card, with a drawn wave and the real progress control kept', () => {
  const {host, model, view} = mount();
  const root = host.children[0];
  assert.deepEqual(root.children.map(node => node.className), ['onboarding-rail', 'onboarding-main']);
  const main = root.children[1];
  assert.equal(main.children[0].className, 'onboarding-header');
  assert.equal(findAll(host, node => node.className === 'onboarding-step-chip').length, 6);
  assert.equal(findAll(host, node => cls(node) === 'onboarding-wave').length, 1);
  assert.equal(findAll(host, node => cls(node) === 'onboarding-art').length, 1, 'the welcome step draws its lock');
  const progress = findAll(host, node => node.localName === 'md-linear-progress' || node.localName === 'progress');
  assert.equal(progress.length, 1);
  model.next();
  view.render();
  assert.equal(findAll(host, node => cls(node) === 'onboarding-art').length, 0, 'only the welcome step has the lock');
  assert.equal(findAll(host, node => cls(node) === 'onboarding-wave-fill').length, 1);
  view.destroy();
});

test('the drive wizard shows a labelled preview of the drive being made', () => {
  const dialog = read('src/renderer/features/docker-hub-drive/dialog.js');
  assert.match(dialog, /makingCard\(\)/);
  assert.match(read('src/renderer/features/docker-hub-drive/copy.js'), /makingCaption: \['A preview\./);
});
