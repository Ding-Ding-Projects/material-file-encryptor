import test from 'node:test';
import assert from 'node:assert/strict';
import {DATA_FOLDERS_COPY, CODE_KEYS} from '../src/renderer/features/data-folders/copy.js';
import {REFUSAL} from '../src/main/data-folders/folder-rules.js';

class Node {
  constructor(tag, owner) { this.localName = tag; this.ownerDocument = owner; this.children = []; this.attributes = {}; this.listeners = {}; this.disabled = false; this.className = ''; this.textContent = ''; this.value = ''; this.selected = false; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  setAttribute(name, value) { this.attributes[name] = String(value); if (name === 'id') this.id = String(value); }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  focus() { this.focused = true; }
  *walk() { yield this; for (const child of this.children) if (child instanceof Node) yield* child.walk(); }
}
function createDocument() {
  const document = {createElement: tag => new Node(tag, document), nodes: [], getElementById: id => { for (const node of document.root.walk()) if (node.id === id) return node; return null; }};
  document.root = new Node('section', document);
  return document;
}
const {mountDataFolders} = await import('../src/renderer/features/data-folders/index.js');
const all = section => [...section.walk()];
const byId = (section, id) => all(section).find(node => node.id === id);
const texts = section => all(section).map(node => node.textContent).filter(Boolean);
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const click = async node => { await node.listeners.click(); await settle(); };

const status = (extra = {}) => ({profile: {current: 'C:\\AppData\\app', default: 'C:\\AppData\\app', custom: false, pending: null}, save: {current: 'C:\\Documents', default: 'C:\\Documents', custom: false}, history: {profile: {lastOk: true, lastAt: Date.UTC(2026, 11, 1, 12, 5)}}, removable: null, lastResult: null, ...extra});

function mount(service, language = 'en') {
  const document = createDocument();
  const handle = mountDataFolders(document.root, {service, getLanguage: () => language});
  return {document, handle, section: document.root};
}

test('every folder row has a real Choose button and a Reset button and no typed-path field', async () => {
  const {section} = mount({dataFoldersStatus: async () => status()});
  await settle();
  for (const which of ['profile', 'save']) { assert.ok(byId(section, `settings-folders-${which}-choose`), `${which} has a picker button`); assert.ok(byId(section, `settings-folders-${which}-reset`)); }
  assert.equal(all(section).some(node => /text-field|textarea|^input$/.test(node.localName)), false, 'a typed-path-only field would be a defect');
  assert.equal(byId(section, 'settings-folders-profile-reset').disabled, true, 'nothing to reset at the default');
  assert.ok(texts(section).includes('C:\\AppData\\app'));
});

test('a refused folder shows the exact rule in words and never calls set', async () => {
  let sets = 0;
  const {section} = mount({dataFoldersStatus: async () => status(), dataFoldersChoose: async () => ({picked: 'C:\\Program Files\\x', validation: {ok: false, code: REFUSAL.INSTALL_FOLDER}}), dataFoldersSet: async () => { sets++; return {ok: true}; }});
  await settle();
  await click(byId(section, 'settings-folders-profile-choose'));
  assert.equal(byId(section, 'settings-folders-profile-message').textContent, 'That is inside the application install folder.');
  assert.equal(byId(section, 'settings-folders-profile-apply'), undefined);
  assert.equal(sets, 0);
});

test('a valid profile folder is applied with the exact path and mode, and the restart notice appears', async () => {
  const calls = [];
  let current = status();
  const {section} = mount({
    dataFoldersStatus: async () => current,
    dataFoldersChoose: async () => ({picked: 'D:\\Profiles\\mfe', validation: {ok: true, path: 'D:\\Profiles\\mfe'}}),
    dataFoldersSet: async (...args) => { calls.push(args); current = status({profile: {...status().profile, pending: {to: 'D:\\Profiles\\mfe', mode: 'move'}}}); return {ok: true, restartRequired: true}; },
  });
  await settle();
  await click(byId(section, 'settings-folders-profile-choose'));
  await click(byId(section, 'settings-folders-profile-apply'));
  assert.deepEqual(calls, [['profile', 'D:\\Profiles\\mfe', 'move']]);
  assert.ok(texts(section).some(line => line.includes('Waiting for restart: D:\\Profiles\\mfe')));
  assert.ok(byId(section, 'settings-folders-profile-cancel-pending'));
});

test('the old folder is offered for removal only when the main process reports one, and removal goes through the service', async () => {
  let removed = 0;
  let current = status({removable: {path: 'C:\\old', kept: 'D:\\new', which: 'profile'}});
  const {section} = mount({dataFoldersStatus: async () => current, dataFoldersRemoveOld: async () => { removed++; current = status(); return {ok: true}; }});
  await settle();
  await click(byId(section, 'settings-folders-remove-old'));
  assert.equal(removed, 1);
  assert.equal(byId(section, 'settings-folders-remove-old'), undefined);
});

test('a failed last change and a failed history save are shown, not hidden', async () => {
  const {section} = mount({dataFoldersStatus: async () => status({lastResult: {ok: false, code: 'COPY_FAILED', message: 'disk gone'}, history: {profile: {lastOk: false, lastError: 'GIT_UNAVAILABLE'}}})});
  await settle();
  assert.ok(texts(section).some(line => line.includes('The last folder change did not finish: disk gone')));
  assert.ok(texts(section).some(line => line.includes('History could not be saved (GIT_UNAVAILABLE)')));
});

test('Cantonese wording is used when that language is selected', async () => {
  const {section} = mount({dataFoldersStatus: async () => status()}, 'yue');
  await settle();
  assert.ok(texts(section).includes('個人檔案資料夾'));
  assert.ok(texts(section).includes('儲存資料夾'));
});

test('every refusal code has Cantonese wording and a message key', () => {
  for (const code of Object.values(REFUSAL)) { assert.ok(CODE_KEYS[code], `${code} has a message key`); assert.ok(DATA_FOLDERS_COPY[CODE_KEYS[code]], `${code} has Cantonese wording`); }
});

test('an unavailable service is reported instead of showing working-looking controls', async () => {
  const {section} = mount({dataFoldersStatus: async () => { throw new Error('no'); }});
  await settle();
  assert.ok(texts(section).includes('Folder choices are not available in this build.'));
  assert.equal(byId(section, 'settings-folders-profile-choose').disabled, true);
});
