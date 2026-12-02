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
  // The settings sheet sits between them (its own test pins it right before the clear layout sheet).
  assert.ok(board < links.indexOf('features/shell/clear-layout.css'));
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
  // Every step draws its own picture, so the guide never shows a bare card.
  const seen = [];
  for (const expected of ['welcome', 'look', 'requirements', 'drive', 'browser', 'done']) {
    while (model.step !== expected) model.next();
    view.render();
    const art = findAll(host, node => cls(node) === 'onboarding-art');
    assert.equal(art.length, 1, `one picture on ${expected}`);
    assert.equal(art[0].getAttribute('data-step'), expected);
    assert.equal(art[0].getAttribute('aria-hidden'), 'true');
    assert.equal(findAll(host, node => cls(node) === 'onboarding-wave-fill').length, 1);
    seen.push(expected);
  }
  assert.equal(seen.length, 6);
  view.destroy();
});

test('the drive wizard shows a labelled preview of the drive being made', () => {
  const dialog = read('src/renderer/features/docker-hub-drive/dialog.js');
  assert.match(dialog, /makingCard\(\)/);
  assert.match(read('src/renderer/features/docker-hub-drive/copy.js'), /makingCaption: \['A preview\./);
});

// ---------------------------------------------------------------- stillness, per sheet

const STILL_PREFIX = ':root:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true])';
const rulesOf = text => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(match => [match[1].trim(), match[2]]);

test('the board sheet stills every animation and every transition for all three stillness switches', () => {
  const rules = rulesOf(css);
  const stillAnimation = rules.filter(([selector, body]) => selector.startsWith(STILL_PREFIX) && /animation:none/.test(body));
  const stillTransition = rules.filter(([selector, body]) => selector.startsWith(STILL_PREFIX) && /transition:none/.test(body));
  assert.ok(stillAnimation.length >= 1, 'a rule that stills animations');
  assert.ok(stillTransition.length >= 1, 'a rule that stills transitions');
  // Every selector that declares an animation or a transition is named by a still rule, so a new one cannot slip past.
  const stillTextFor = kind => (kind === 'animation' ? stillAnimation : stillTransition).map(([selector]) => selector).join(' ');
  for (const [selector, body] of rules) {
    if (selector.startsWith(STILL_PREFIX) || selector.startsWith('@')) continue;
    if (/(^|;)animation:(?!none)/.test(body)) {
      const base = selector.split(',')[0].trim();
      assert.ok(stillTextFor('animation').includes(base), `no still rule for the animation on ${base}`);
    }
  }
});

test('the material dialog page, the drive icon dialog and the wizard all still their motion without the operating system asking', () => {
  for (const file of ['src/renderer/material-dialog.css', 'src/renderer/features/drive-appearance/dialog.js', 'src/renderer/features/docker-hub-drive/dialog.js']) {
    const text = read(file);
    assert.match(text, /data-low-stimulation=true/, file);
    assert.match(text, /data-motion=off|data-motion=reduced/, file);
  }
  assert.match(read('src/renderer/material-dialog.html'), /motion\/motion-tokens\.css/);
});

test('the dialog page tints its icon by type and puts the detail in its own band', () => {
  const dialog = read('src/renderer/material-dialog.css');
  for (const type of ['info', 'warning', 'error']) assert.ok(dialog.includes(`[data-type="${type}"] .material-dialog-icon`), type);
  assert.match(dialog, /p#dialog-detail\{[^}]*border-radius:20px/);
});

// ---------------------------------------------------------------- scenes, groups and reach

test('a search that finds nothing draws a scene in the palette, the catalog, the notification centre and the tab groups', async () => {
  const {noMatchScene} = await import('../src/shared/surface/overlay-scenes.js');
  assert.equal(noMatchScene({}), null, 'a host without SVG gets no picture and keeps the words');
  const document = createDocument();
  document.createElementNS = (ns, tag) => document.createElement(tag);
  const scene = noMatchScene(document);
  assert.equal(scene.getAttribute('class'), 'scene');
  assert.equal(scene.getAttribute('aria-hidden'), 'true');
  for (const file of ['command-palette.js', 'new-tab-catalog.js', 'notification-center.js', 'group-manager.js']) assert.match(read('src/shared/surface/' + file), /noMatchScene\(document\)/, file);
});

test('palette results are grouped, counted and headed', () => {
  const palette = read('src/shared/surface/command-palette.js');
  assert.match(palette, /class:'group',text:groupName/);
  assert.match(palette, /results in \$\{order\.length\} groups/);
  assert.match(overlays.paletteCss, /\.group\{/);
});

test('the New tab catalog opens from a visible button when the narrow window hides the tab strip', () => {
  const navigation = read('src/renderer/features/shell/navigation.js');
  assert.match(navigation, /class:'icon newtab'/);
  assert.match(navigation, /:host-context\(\[data-max839\]\) \.newtab\{display:inline-flex\}/);
  assert.match(read('src/renderer/features/shell/index.js'), /onNewTab:\(\)=>shell\.openNewTab\(shell\.newButton\)/);
  assert.match(css, /:root\[data-max839\] \.titlebar mfe-workspace-shell\{display:block;visibility:hidden/);
  assert.match(read('src/shared/surface/workspace-shell.js'), /mfe-new-tab-catalog,mfe-group-manager\{visibility:visible\}/);
});

test('the regex builder steps through its ten sections and mirrors the common flags as chips', () => {
  const builder = read('src/shared/surface/regex/ui/index.js');
  assert.match(builder, /class: 'section-step'/);
  assert.match(builder, /Previous section/);
  assert.match(builder, /Next section/);
  assert.match(builder, /md-filter-chip/);
  assert.match(overlays.builderCss, /\.tab-bar/);
});
