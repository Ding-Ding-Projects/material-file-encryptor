import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessDocument} from './helpers/local-access-dom.js';

const flush = async () => { for (let index = 0; index < 8; index++) await new Promise(resolve => setImmediate(resolve)); };
function scene() {
  const doc = createAccessDocument(), create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = create(tag);
    node.localName = tag; node.style = {}; node.classList = {add() {}}; node.hidden = false; node.disabled = false; node.checked = false; node.type = ''; node.tabIndex = 0; node.files = [];
    node.click = async function () { if (!this.disabled) await this.dispatchEvent({type: 'click', target: this, preventDefault() {}}); };
    return node;
  };
  globalThis.document = doc;
  globalThis.getComputedStyle = () => ({getPropertyValue: () => ''});
  const root = doc.createElement('main');
  doc.body.append(root);
  return {doc, root};
}
const buttons = (root, text) => root.querySelectorAll('md-outlined-button').concat(root.querySelectorAll('md-filled-button'), root.querySelectorAll('md-text-button')).filter(node => node.textContent.includes(text));
const project = {version: 1, product: {name: 'Demo', version: '2.0.0', publisher: '', appId: '{6F1C0000-0000-4000-8000-0000000000AA}', exe: 'Demo.exe', icon: ''}, payload: {folder: 'dist/win-unpacked', exclude: ['*.pdb']}, install: {scope: 'user', startMenu: true, desktop: false, launchAfter: true}, targets: {inno: true, nsis: true, msi: true, squirrel: true, sfx: true, zip: true, vhdx: false}, pages: {welcome: {show: true, title: 'Welcome to Demo setup', text: 'Hello'}, license: {show: false, file: ''}, readme: {show: false, file: ''}, directory: {show: true}, shortcuts: {show: true}, finish: {show: true, title: 'Done', text: 'Installed'}}, output: 'out/installers', signing: {enabled: false}};
const tools = [{id: 'inno', name: 'Inno Setup', version: '6.4.3', state: 'ready', pinned: true}, {id: 'nsis', name: 'NSIS', version: '3.11', state: 'missing'}, {id: 'zip', name: 'Built in', version: 'app', state: 'ready'}];

test('installer builder page: empty folder, targets, a failed target and live build events', async () => {
  const {mountInstallerBuilder} = await import('../src/renderer/features/installer-builder/index.js');
  const {root} = scene();
  let current = {folder: null, project: null, tools};
  const calls = [];
  let listener = null;
  const request = async (action, payload) => {
    calls.push({action, payload});
    if (action === 'status') return current;
    if (action === 'create') { current = {folder: 'C:\\app', project, names: {inno: 'Demo-2.0.0-setup.exe', nsis: 'Demo-2.0.0-nsis.exe', msi: 'Demo-2.0.0-x64.msi', squirrel: 'squirrel', sfx: 'Demo-2.0.0-portable.exe', zip: 'Demo-2.0.0-win-x64.zip'}, tools, receipt: {results: [{target: 'nsis', state: 'failed', error: 'makensis.exe exited with 1. The earlier NSIS output was kept.'}, {target: 'zip', state: 'built', outputs: [{file: 'Demo-2.0.0-win-x64.zip', bytes: 2048, sha256: 'ab'.repeat(32), signature: 'unchecked'}]}]}}; return current; }
    if (action === 'chooseFolder') { current = {folder: 'C:\\app', project: null, tools}; return current; }
    return {};
  };
  const page = mountInstallerBuilder(root, {request, subscribe: callback => { listener = callback; return () => { listener = null; }; }});
  await flush(); await flush();
  assert.match(root.textContent, /Choose the app to build installers for/);
  assert.match(root.textContent, /NSIS.*not installed/);
  assert.equal(buttons(root, 'Fetch').length, 1);
  await buttons(root, 'Open a project folder')[0].click(); await flush(); await flush();
  assert.match(root.textContent, /No installer project yet/);
  await buttons(root, 'Create from this app')[0].click(); await flush(); await flush();
  const rows = root.querySelectorAll('li').filter(node => node.className === 'ib-target');
  assert.deepEqual(rows.map(row => row.dataset.state), ['none', 'failed', 'none', 'none', 'none', 'built', 'off']);
  assert.match(root.textContent, /6 of 7 switched on · 1 built · unsigned/);
  await root.querySelectorAll('button').find(node => node.className === 'ib-target-pick' && node.textContent.startsWith('NSIS')).click(); await flush();
  const alert = root.querySelectorAll('div').find(node => node.className === 'ib-alert');
  assert.match(alert.textContent, /earlier NSIS output was kept/);
  assert.equal(alert.getAttribute('role'), 'alert');
  await buttons(root, 'Build all')[0].click(); await flush(); await flush();
  assert.deepEqual(calls.find(c => c.action === 'build').payload, {});
  listener({type: 'build', target: 'inno', state: 'building'});
  assert.equal(root.querySelectorAll('li').find(node => node.className === 'ib-target').dataset.state, 'building');
  assert.equal(buttons(root, 'Cancel the build').length, 1);
  listener({type: 'build', target: 'inno', line: 'ISCC 6.4.3 compiling'});
  assert.match(root.querySelectorAll('pre').find(node => node.className === 'ib-log').textContent, /\[inno\] ISCC 6\.4\.3 compiling/);
  page.destroy();
  assert.equal(listener, null);
});

test('installer builder page: setup pages flow and converting an existing script', async () => {
  const {mountInstallerBuilder} = await import('../src/renderer/features/installer-builder/index.js');
  const {root} = scene();
  let current = {folder: 'C:\\app', project: null, tools};
  const calls = [];
  const request = async (action, payload) => {
    calls.push({action, payload});
    if (action === 'status') return current;
    if (action === 'chooseScript') return {chosen: true, name: 'setup.iss', kind: 'iss', project, kept: [{label: 'Product name', value: 'Demo'}], lost: ['The [Code] section (Pascal Script) was not run and is not copied.']};
    if (action === 'createFromChosen') { current = {folder: 'C:\\app', project, names: {}, tools, receipt: null}; return current; }
    if (action === 'chooseFile') return {file: 'LICENSE.txt'};
    return current;
  };
  mountInstallerBuilder(root, {request});
  await flush(); await flush();
  await buttons(root, 'Convert an installer script')[0].click(); await flush(); await flush();
  assert.match(root.textContent, /Convert setup\.iss/);
  assert.match(root.textContent, /Product name: Demo/);
  assert.match(root.textContent, /\[Code\] section/);
  await buttons(root, 'Create this project')[0].click(); await flush(); await flush();
  assert.ok(calls.some(c => c.action === 'createFromChosen'));
  await root.querySelectorAll('button').find(node => node.getAttribute('role') === 'tab' && node.textContent === 'Setup pages').click(); await flush();
  const flow = root.querySelectorAll('li').filter(node => node.className === 'ib-flow-page');
  assert.deepEqual(flow.map(node => node.dataset.shown), ['true', 'false', 'false', 'true', 'true', 'true', 'true']);
  await root.querySelectorAll('button').find(node => node.className === 'ib-flow-pick' && node.textContent.startsWith('Licence')).click(); await flush();
  await buttons(root, 'Choose a file')[0].click(); await flush(); await flush();
  assert.match(root.textContent, /File: LICENSE\.txt/);
  await buttons(root, 'Save project')[0].click(); await flush(); await flush();
  const saved = calls.filter(c => c.action === 'save').at(-1).payload.project;
  assert.deepEqual(saved.pages.license, {show: true, file: 'LICENSE.txt'});
});

test('installer builder page: a refresh keeps unsaved edits and saving does not warn', async () => {
  const {mountInstallerBuilder} = await import('../src/renderer/features/installer-builder/index.js');
  const {root} = scene();
  let saved = structuredClone(project);
  const request = async (action, payload) => {
    if (action === 'status') return {folder: 'C:\\app', project: structuredClone(saved), names: {}, tools, receipt: null};
    if (action === 'save') { saved = structuredClone(payload.project); return {}; }
    return {};
  };
  const page = mountInstallerBuilder(root, {request});
  await flush(); await flush();
  const name = root.querySelectorAll('md-outlined-text-field').concat(root.querySelectorAll('input')).find(node => node.getAttribute('aria-label') === 'Product name');
  name.value = 'Renamed'; name.dispatchEvent({type: 'input', target: name});
  await page.refresh(); await flush();
  assert.equal(root.querySelectorAll('md-outlined-text-field').concat(root.querySelectorAll('input')).find(node => node.getAttribute('aria-label') === 'Product name').value, 'Renamed');
  await buttons(root, 'Save project')[0].click(); await flush(); await flush();
  assert.equal(saved.product.name, 'Renamed');
  assert.doesNotMatch(root.textContent, /changed on disk/);
});
