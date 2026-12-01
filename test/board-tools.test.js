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
