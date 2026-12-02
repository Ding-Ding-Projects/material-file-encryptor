import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createAccessDocument} from './helpers/local-access-dom.js';

globalThis.HTMLElement = class {};
const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/renderer/features/toolbox/board-tools.css');
const flush = async () => { for (let index = 0; index < 8; index++) await new Promise(resolve => setImmediate(resolve)); };

function scene() {
  const doc = createAccessDocument(), create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = create(tag);
    node.localName = tag; node.style = {}; node.classList = {add() {}}; node.hidden = false; node.disabled = false; node.checked = false; node.type = ''; node.tabIndex = 0; node.files = [];
    node.click = async function () { if (!this.disabled) await this.dispatchEvent({type: 'click', target: this, preventDefault() {}}); };
    if (tag === 'mfe-search') { node.query = ''; node.render = () => {}; node.filter = async rows => rows; node.generation = 0; }
    return node;
  };
  globalThis.document = doc;
  globalThis.getComputedStyle = () => ({getPropertyValue: () => ''});
  const root = doc.createElement('main');
  doc.body.append(root);
  return {doc, root};
}
const buttons = (root, text) => root.querySelectorAll('md-outlined-button').concat(root.querySelectorAll('md-filled-button'), root.querySelectorAll('md-text-button')).filter(node => node.textContent.includes(text));

test('virtual disks: a warning route notice, tool chips, a labelled table with a Detach column and a Detach tab list', async () => {
  const {mountVirtualDisks} = await import('../src/renderer/features/virtual-disks/index.js');
  const {root} = scene();
  const calls = [], confirmations = [];
  const request = async (action, payload) => {
    calls.push({action, payload});
    if (action === 'capabilities') return {supported: true, storage: true, hyperv: false, diskpart: true, elevated: false};
    if (action === 'list') return {status: 'done', result: {disks: [{number: 2, path: 'D:\\vm\\Archive.vhdx', sizeBytes: 60 * 1024 ** 3, letters: ['X:'], readOnly: false}]}};
    return {status: 'done', result: {}};
  };
  const mounted = mountVirtualDisks(root, {request, confirmDestructive: async (id, affected) => { confirmations.push({id, affected}); return true; }});
  await flush();
  const routes = root.querySelectorAll('p').find(node => node.dataset.role === 'routes');
  assert.equal(routes.dataset.tone, 'warning');
  const chips = root.querySelectorAll('span').filter(node => node.className === 'vd-chip');
  assert.deepEqual(chips.map(chip => chip.dataset.found), ['true', 'false', 'true']);
  // The table keeps the full path in the page and labels every cell for the narrow card layout.
  assert.match(root.textContent, /D:\\vm\\Archive\.vhdx/);
  const cells = root.querySelectorAll('td');
  assert.ok(cells.length >= 6 && cells.every(cell => cell.dataset.label));
  // The Detach tab lists the same disk with its own button; both buttons go through the named confirmation.
  const detachPanel = root.querySelectorAll('div').find(node => node.dataset.role === 'detach');
  assert.ok(detachPanel && /Archive\.vhdx/.test(detachPanel.textContent));
  const detachButtons = buttons(root, 'Detach');
  assert.equal(detachButtons.length, 2, 'one in the table, one in the Detach tab');
  await detachButtons[0].click();
  await flush();
  assert.equal(confirmations[0].id, 'desktop.virtual-disk-detach');
  assert.ok(calls.some(call => call.action === 'detach' && call.payload.path === 'D:\\vm\\Archive.vhdx'));
  mounted.destroy();
});

test('virtual disks: the sheet folds the Detach panel to its own tab and turns the table into labelled cards when narrow', () => {
  assert.match(css, /\[data-bt-tab=detach\] \.studio-grid>\.vd-detach\{display:grid\}/);
  assert.match(css, /\.vd-routes\[data-tone=warning\]/);
  assert.match(css, /content:attr\(data-label\)/);
});

test('servers: each card names its target and version, offers Change setting and Install plugin, and a target filter narrows the list', async () => {
  const {mountServerTargets} = await import('../src/renderer/features/server-manager/targets-panel.js');
  const {root} = scene();
  const base = {licenseAccepted: true, port: 25565, memoryMb: 2048, distribution: {integrity: 'sha256'}, extensions: []};
  const servers = [{...base, serverId: 'a', name: 'Alpha', target: 'local-process', flavor: 'paper', version: '1.21', state: 'running'}, {...base, serverId: 'b', name: 'Beta', target: 'local-container', flavor: 'vanilla', version: '1.20', state: 'stopped'}];
  const calls = [];
  const request = async action => { calls.push(action); if (action === 'targets') return {targets: [], servers}; if (action === 'servers') return {servers}; if (action === 'serverSettings') return {descriptors: [], values: {}}; return {}; };
  const mounted = mountServerTargets(root, {request, getLanguage: () => 'en'});
  await flush();
  assert.match(root.textContent, /Local process · paper 1\.21/);
  const vanillaPlugin = buttons(root, 'Install plugin').find(node => node.closest?.('article')?.textContent.includes('Beta')) ?? buttons(root, 'Install plugin')[1];
  assert.equal(vanillaPlugin.disabled, true, 'a vanilla server has no plugins');
  await buttons(root, 'Change setting')[0].click();
  await flush();
  assert.ok(calls.includes('serverSettings'), 'Change setting opens the Settings tab and loads it');
  const options = root.querySelectorAll('button').filter(node => node.className === 'server-target-option');
  assert.deepEqual(options.map(node => node.textContent), ['All targets', 'Local process', 'Local container']);
  await options[2].click();
  await flush();
  assert.equal(root.querySelectorAll('article').length, 1);
  mounted.destroy();
});

test('extension popup: a pairing chip follows the real state and Pair or Disconnect steps aside only while it cannot be used', () => {
  const html = read('browser-extension/popup.html'), js = read('browser-extension/popup.js'), popupCss = read('browser-extension/popup.css');
  assert.match(html, /id="pair-chip"[^>]*aria-hidden="true"/, 'the chip repeats the status line, so it is hidden from screen readers');
  assert.match(html, /id="pair"/); assert.match(html, /id="disconnect"/);
  assert.match(js, /\$\('pair-chip'\)\.setAttribute\('data-state',chip\)/);
  assert.match(js, /setAttribute\('data-paired',String\(paired\)\)/);
  assert.match(popupCss, /:root\[data-paired=true\] #pair/);
  assert.match(popupCss, /:root:not\(\[data-paired=true\]\) #disconnect/);
});

test('page groups: every tool keeps its own page and each group page draws the same Material tab track', async () => {
  const {GROUP_TABS} = await import('../src/renderer/features/toolbox/board-tools.js');
  assert.deepEqual(GROUP_TABS.map(group => group.pages.map(([id]) => id)), [['quicktype', 'base64-tools'], ['drawing', 'screen-recording'], ['workflow', 'live-charts', 'status', 'dimsum']]);
  const source = read('src/renderer/features/toolbox/board-tools.js');
  assert.match(source, /createElement\('md-tabs'\); bar\.className = 'bt-group-tabs'/);
  assert.doesNotMatch(source, /createElement\('button'\)/, 'tabs are Material tabs, not raw buttons');
  assert.match(read('src/renderer/app.js'), /addEventListener\('mfe:open-view'/);
  assert.match(css, /md-tabs\.bt-group-tabs\{/);
});

test('extension options: a side rail lists every section while one is open and opens sections only through the Home cards', () => {
  const html = read('browser-extension/options.html'), rail = read('browser-extension/section-rail.js'), optionsCss = read('browser-extension/options.css');
  assert.match(html, /<script type="module" src="section-rail\.js"><\/script>/);
  assert.match(read('scripts/build-browser-extension.mjs'), /'publishing-entry\.js','section-rail\.js'/, 'the staged extension carries the rail');
  assert.match(rail, /entry\.addEventListener\('click', \(\) => \{ if \(entry\.dataset\.current !== 'true'\) card\.click\(\); \}\)/, 'the Home card stays the only route that opens a section');
  assert.match(rail, /ArrowDown/); assert.match(rail, /'End'/);
  assert.doesNotMatch(rail, /createElement\('button'\)|innerHTML|\.style\./);
  assert.match(optionsCss, /:root\[data-view=section\] main\{[^}]*grid-template-columns:minmax\(200px,232px\) minmax\(0,1fr\)/);
  assert.match(optionsCss, /\.section-rail-entry\[data-current=true\]\{/);
  assert.match(optionsCss, /@media\(max-width:760px\)\{[^@]*flex-wrap:wrap/);
});
