import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessDocument, FixtureCSSStyleSheet} from './helpers/local-access-dom.js';
import {STARTERS} from '../src/shared/site-builder/starters.js';

const flush = async () => { for (let index = 0; index < 12; index++) await new Promise(resolve => setImmediate(resolve)); };
function scene() {
  const doc = createAccessDocument(), create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = create(tag);
    node.style = {setProperty() {}}; node.classList = {add() {}, remove() {}, toggle() {}, contains: () => false}; node.hidden = false; node.files = [];
    node.attachShadow = function () { this.shadowRoot = create('shadow-root'); this.shadowRoot.adoptedStyleSheets = []; return this.shadowRoot; };
    return node;
  };
  doc.defaultView = {CSSStyleSheet: FixtureCSSStyleSheet};
  globalThis.document = doc;
  globalThis.CSS = {escape: value => String(value).replace(/["\\]/g, '\\$&')};
  globalThis.getComputedStyle = () => ({getPropertyValue: () => ''});
  const root = doc.createElement('main');
  doc.body.append(root);
  return {doc, root};
}
const project = () => STARTERS.find(s => s.id === 'landing').build('Shop');

test('Website builder preview: media queries become container queries and every element renders', async () => {
  const {previewCss} = await import('../src/renderer/features/site-builder/preview.js');
  const css = previewCss('.a{color:red}\n@media (max-width:900px){.a{color:blue}}\n@media (max-width:600px){.b{margin:0}}');
  assert.match(css, /@container site \(max-width:\s*900px\)/);
  assert.match(css, /@container site \(max-width:\s*600px\)/);
  assert.doesNotMatch(css, /@media/);
});

test('Website builder preview: renders the page into a shadow root, marks the selection and reports clicks and drops', async () => {
  const {renderPreview} = await import('../src/renderer/features/site-builder/preview.js');
  const {doc} = scene();
  const host = doc.createElement('div');
  const p = project();
  const first = p.pages[0].root.children[0];
  const picks = [], drops = [];
  const wrap = renderPreview(host, p, p.pages[0].id, {selected: first.id, editable: true, onSelect: id => picks.push(id), onDrop: (id, what) => drops.push([id, what])});
  assert.ok(host.shadowRoot, 'shadow root created');
  assert.equal(host.shadowRoot.adoptedStyleSheets.length, 1);
  assert.match(host.shadowRoot.adoptedStyleSheets[0].cssText, /\.e-/);
  const node = host.shadowRoot.querySelectorAll('*').find(n => n.dataset.siteId === first.id);
  assert.ok(node, 'selected element rendered');
  assert.ok(node.hasAttribute('data-site-selected'));
  await wrap.dispatchEvent({type: 'click', target: node, preventDefault() {}});
  assert.deepEqual(picks, [first.id]);
  await wrap.dispatchEvent({type: 'drop', target: node, preventDefault() {}, dataTransfer: {getData: () => 'new:heading'}});
  assert.deepEqual(drops, [[first.id, 'new:heading']]);
  // Re-rendering reuses the same shadow root.
  const shadow = host.shadowRoot;
  renderPreview(host, p, p.pages[0].id);
  assert.equal(host.shadowRoot, shadow);
});

test('Website builder page: lists projects, opens the editor and saves a version', async () => {
  const {mountSiteBuilder} = await import('../src/renderer/features/site-builder/index.js');
  const {root} = scene();
  const calls = []; let saved = null;
  const request = async (action, payload) => {
    calls.push({action, payload});
    switch (action) {
      case 'list': return [{id: 'p1', name: 'Shop', pages: 1, version: 1, live: [], project: project()}];
      case 'starters': return STARTERS.map(s => ({id: s.id, name: s.name}));
      case 'open': return {project: project(), versions: [{version: 1, message: 'Created', time: '2026-12-10T00:00:00Z'}]};
      case 'save': saved = payload.project; return {version: 2};
      case 'versions': return [{version: 1}, {version: 2}];
      case 'targets': return [{id: 'local', available: true}, {id: 'docker', available: false, reason: 'Docker is not running'}];
      case 'deployments': return [];
      default: return {};
    }
  };
  const dispose = mountSiteBuilder(root, {request, subscribe: () => () => {}, confirmDestructive: async () => true});
  await flush();
  assert.ok(calls.some(c => c.action === 'list'));
  assert.match(root.textContent, /Shop/);
  const openButton = root.querySelectorAll('*').find(n => /^MD-(FILLED|OUTLINED|TEXT)-BUTTON$/.test(n.tagName) && n.getAttribute('aria-label') === 'Open');
  assert.ok(openButton, 'Open button present');
  await openButton.click(); await flush();
  assert.ok(calls.some(c => c.action === 'open' && c.payload.id === 'p1'));
  const saveButton = root.querySelectorAll('*').find(n => /^MD-(FILLED|OUTLINED|TEXT)-BUTTON$/.test(n.tagName) && n.getAttribute('aria-label') === 'Save version');
  assert.ok(saveButton, 'Save button present');
  await saveButton.click(); await flush();
  assert.ok(saved, 'save sent the project');
  assert.equal(saved.pages[0].route, '/');
  if (typeof dispose === 'function') dispose();
});

