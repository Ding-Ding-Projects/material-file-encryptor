import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/renderer/features/toolbox/board-tools.css');
const html = read('src/renderer/index.html');
const PAGES = ['converter', 'quicktype', 'base64-tools', 'drawing', 'screen-recording', 'ollama', 'virtual-disks', 'server-manager', 'browser-pairing'];

test('the tool page sheet is linked before the clear layout sheet and covers every tool page', () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]);
  assert.ok(links.indexOf('features/toolbox/board-tools.css') > -1);
  assert.ok(links.indexOf('features/toolbox/board-tools.css') < links.indexOf('features/shell/clear-layout.css'));
  for (const page of PAGES) assert.ok(css.includes('#view-' + page), page);
});

test('the sheet uses shared motion tokens and no literal easing curve, inline style or hard-coded duration', () => {
  const withoutFallbacks = css.replace(/var\((?:[^()]|\([^()]*\))*\)/g, 'var()');
  assert.doesNotMatch(withoutFallbacks, /cubic-bezier\(/, 'a literal curve outside a var() fallback');
  assert.match(css, /var\(--motion-card-duration/);
  assert.match(css, /var\(--motion-card-stagger/);
  assert.doesNotMatch(css, /style=|\sstyle\./);
  assert.doesNotMatch(css, /transition:[^;}]*\s\d+m?s\s/);
});

test('every hover and focus rule has a transition and motion can be switched off, reduced or calmed', () => {
  assert.match(css, /md-filled-button[^{]*\{[^}]*transition:--bt-radius/);
  assert.match(css, /\.toolbox-button\{[^}]*transition:border-radius/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(css, /:root:is\(\[data-motion=off\],\[data-motion=reduced\],\[data-low-stimulation=true\]\)/);
  assert.match(css, /animation:none!important/);
});

test('narrow windows get one column and wrapping buttons', () => {
  assert.match(css, /:root\[data-max560\]/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /md-tabs\{[^}]*overflow-x:auto/);
});

test('scene decoration adds a drawn scene once, before the page text, and removes it on destroy', async () => {
  const {decorateToolPages, TOOL_SCENES} = await import('../src/renderer/features/toolbox/board-tools.js');
  assert.ok(TOOL_SCENES.length >= 4);
  for (const [selector, kind] of TOOL_SCENES) { assert.match(selector, /^#view-/); assert.ok(kind); }
  class Node_ {
    constructor(tag) { this.tag = tag; this.classList = {contains: name => this.className?.split(' ').includes(name)}; this.dataset = {}; this.children = []; this.hidden = false; this.textContent = ''; this.previousElementSibling = null; this.attrs = {}; }
    setAttribute(name, value) { this.attrs[name] = value; } append(child) { this.children.push(child); }
    before(node) { this.host.scene.push(node); this.previousElementSibling = node; } remove() {}
  }
  const target = new Node_('p'); target.textContent = 'No virtual disks are attached right now.';
  const scene = [];
  target.host = {scene};
  const doc = {
    body: {},
    createElement: tag => new Node_(tag),
    createElementNS: (ns, tag) => new Node_(tag),
    querySelectorAll: selector => selector.includes('virtual-disks') ? [target] : []
  };
  globalThis.MutationObserver = class { observe() {} disconnect() {} };
  const handle = decorateToolPages({doc});
  assert.equal(scene.length, 1);
  assert.equal(scene[0].className, 'bt-scene');
  assert.equal(scene[0].attrs['aria-hidden'], 'true');
  handle.destroy();
  // A second pass must not add another scene before a target that already has one.
  decorateToolPages({doc}).destroy();
  assert.equal(scene.length, 1);
});

test('empty and done scenes follow the entries a list really holds, and a lone message line is not an entry', async () => {
  const {sceneActive} = await import('../src/renderer/features/toolbox/board-tools.js');
  const node = (tag, extra = {}) => ({tagName: tag, classList: {contains: () => false}, children: [], textContent: '', ...extra});
  const message = node('DIV', {children: [node('P')], textContent: 'No conversion jobs on this page.'});
  const filled = node('DIV', {children: [node('ARTICLE')], textContent: 'report'});
  assert.equal(sceneActive('empty', message), true);
  assert.equal(sceneActive('done', message), false);
  assert.equal(sceneActive('empty', filled), false);
  assert.equal(sceneActive('done', filled), true);
  assert.equal(sceneActive('always', node('PRE')), true);
  assert.equal(sceneActive('always', node('PRE', {textContent: 'a.pdf'})), false);
});

test('the converter side card lists only the categories the catalogue loaded and follows the language mode', async () => {
  const {decorateConverterSide, modeOf, words} = await import('../src/renderer/features/toolbox/board-tools.js');
  const make = tag => { const n = {tagName: tag, dataset: {}, children: [], textContent: '', className: '', remove() { n.removed = true; }, append(c) { n.children.push(c); }, replaceChildren(...c) { n.children = c; }}; return n; };
  const names = ['Images', 'Audio'].map(text => ({textContent: text}));
  let title = 'Converter';
  const suite = {querySelectorAll: () => names, querySelector: () => side};
  let side = null;
  const doc = {documentElement: {lang: 'en'}, querySelector: selector => selector === '.page-intro-title' ? {textContent: title} : suite, createElement: make};
  suite.append = node => { side = node; };
  decorateConverterSide(doc);
  assert.equal(side.children[1].children.length, 2);
  assert.equal(side.children[0].textContent, 'What it can change');
  title = 'Converter \u00b7 \u8f49\u63db\u5de5\u5177';
  assert.equal(modeOf(doc), 'bilingual');
  assert.match(words(doc, 'a', 'b'), /^a \u00b7 b$/);
  names.length = 0; decorateConverterSide(doc);
  assert.equal(side.removed, true);
});

test('a missing type generator component gets a plain unavailable state, not a raw module error', async () => {
  const source = fs.readFileSync(new URL('../src/renderer/features/quicktype/index.js', import.meta.url), 'utf8');
  assert.match(source, /export const isComponentMissing/);
  assert.match(source, /bt-unavailable/);
  assert.match(source, /Technical detail/);
});

test('section tabs are written once per page, keep every part in the page and are driven by an attribute the sheet reads', async () => {
  const {SECTION_TABS} = await import('../src/renderer/features/toolbox/board-tools.js');
  assert.deepEqual(SECTION_TABS.map(spec => spec.id), ['virtual-disks', 'servers']);
  for (const spec of SECTION_TABS) {
    assert.ok(spec.tabs.length >= 3);
    for (const [id, label] of spec.tabs) { assert.match(css, new RegExp('data-bt-tab=' + id)); assert.equal(label.length, 2); }
  }
  // Folding is done with display only: no part is removed from the page, so every control stays in the tree.
  assert.doesNotMatch(css, /\[data-bt-tab[^{]*\{[^}]*(visibility:hidden|content-visibility)/);
});
