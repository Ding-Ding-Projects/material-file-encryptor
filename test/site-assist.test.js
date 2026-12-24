import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assistText, ASSIST_COPY, createSiteActionQueue, siteReasonProviders, installSiteDisabledExplainer, SITE_SETTING_POINTERS, SITE_QUICK_ENTRIES, createSiteSettingWriters} from '../docs/site/site-assist.js';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// A small stand-in for the parts of the DOM these helpers touch.
class FakeElement {
  constructor(tag, doc) { this.localName = tag; this.ownerDocument = doc; this.children = []; this.dataset = {}; this.attributes = {}; this.hidden = false; this.style = {}; this.listeners = {}; this.textContent = ''; this.parentElement = null; this.classList = {add() {}, toggle() {}}; }
  append(...nodes) { for (const node of nodes) { node.parentElement = this; this.children.push(node); } }
  prepend(node) { node.parentElement = this; this.children.unshift(node); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  setAttribute(name, value) { this.attributes[name] = String(value); if (name === 'id') this.id = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  hasAttribute(name) { return name in this.attributes; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  removeEventListener() {}
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(node => node !== this); }
  matches() { return false; }
  closest() { return null; }
  contains() { return false; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}
function fakeDocument() {
  const timers = [];
  const doc = {
    listeners: {}, byId: new Map(), timers,
    createElement: tag => new FakeElement(tag, doc),
    getElementById: id => doc.byId.get(id) ?? null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener(type, fn) { (doc.listeners[type] ??= []).push(fn); }, removeEventListener() {},
    defaultView: {setTimeout: fn => { timers.push(fn); return timers.length; }, clearTimeout() {}, setInterval: () => 0, innerWidth: 1200, innerHeight: 800, open() {}}
  };
  doc.body = new FakeElement('body', doc);
  return doc;
}
const flush = async doc => { while (doc.timers.length) { await doc.timers.shift()(); await new Promise(resolve => setImmediate(resolve)); } };

test('assistance copy has Cantonese for every English line and follows the language mode', () => {
  for (const [en, yue] of Object.entries(ASSIST_COPY)) assert.ok(yue && typeof yue === 'string', en);
  assert.equal(assistText('en', 'Go to it'), 'Go to it');
  assert.equal(assistText('yue', 'Go to it'), '去嗰度');
  assert.equal(assistText('bilingual', 'Go to it'), 'Go to it · 去嗰度');
  assert.equal(assistText('en', '{count} things block it right now', {count: 3}), '3 things block it right now');
});

test('an action pressed while a job runs is queued, names that job and starts by itself after it ends', async () => {
  const doc = fakeDocument(), host = new FakeElement('section', doc);
  const queue = createSiteActionQueue({host, doc, getLanguage: () => 'en'});
  assert.equal(host.children[0], queue.strip, 'the queue strip sits in the tool');
  assert.equal(queue.strip.hidden, true);
  queue.started('saving');
  assert.match(queue.hint(), /saving is running/);
  const ran = [];
  const entry = queue.enqueue({label: 'exporting', run: async () => { ran.push('exporting'); }});
  queue.enqueue({label: 'deleting', run: async () => { ran.push('deleting'); }});
  assert.equal(entry.blocker, 'saving');
  assert.equal(queue.strip.hidden, false);
  const line = queue.strip.children[1].children.find(node => node.className === 'site-action-queue-line');
  assert.equal(line.textContent, 'Runs after saving · #1');
  assert.deepEqual(ran, [], 'nothing starts while the job runs');
  queue.ended(false);
  await flush(doc);
  assert.deepEqual(ran, ['exporting', 'deleting'], 'queued actions start one at a time, in order');
  assert.equal(queue.strip.hidden, true);
});

test('when the job everything waits for fails, queued actions pause with Try again, Run now and Cancel', async () => {
  const doc = fakeDocument(), host = new FakeElement('section', doc);
  const queue = createSiteActionQueue({host, doc, getLanguage: () => 'yue'});
  queue.started('deploying');
  let ran = 0;
  queue.enqueue({label: 'saving', run: () => { ran += 1; }});
  queue.ended(true);
  await flush(doc);
  assert.equal(ran, 0);
  const row = queue.strip.children[1];
  assert.equal(row.dataset.state, 'paused');
  assert.deepEqual(row.children[2].children.map(node => node.textContent), ['再試', '而家執行', '取消']);
});

test('the explainer reads specific reasons first, then the control\'s own reason, its description, a busy region and its title', () => {
  const doc = fakeDocument();
  const help = new FakeElement('p', doc); help.textContent = 'Wait for the current runtime action to finish.'; doc.byId.set('start-reason', help);
  const assist = installSiteDisabledExplainer({doc, getLanguage: () => 'en', providers: [['#special', () => [{text: 'Special reason', steps: []}]]]});
  const control = (attributes, matches = () => false, busy = false) => { const node = new FakeElement('md-outlined-button', doc); Object.assign(node.attributes, attributes); node.matches = matches; node.closest = selector => (busy && selector === '[aria-busy=true]' ? {} : null); return node; };
  assert.equal(assist.registry.reasons(control({}, selector => selector === '#special'))[0].text, 'Special reason');
  assert.equal(assist.registry.reasons(control({'data-disabled-reason': 'Open a collection first.'}))[0].text, 'Open a collection first.');
  assert.equal(assist.registry.reasons(control({'aria-describedby': 'start-reason disabled-explainer'}))[0].text, 'Wait for the current runtime action to finish.');
  assert.equal(assist.registry.reasons(control({}, () => false, true))[0].text, 'Another job in this section is still running.');
  assert.equal(assist.registry.reasons(control({title: 'Select a vision model first.'}))[0].text, 'Select a vision model first.');
  assert.deepEqual(assist.registry.reasons(control({})), []);
  assert.equal(doc.listeners.pointerdown?.length, 1, 'a touch hold opens the card as well as hover');
  assert.equal(doc.listeners.pointermove?.length, 2, 'hover (desktop explainer) and the touch hold both follow the pointer');
  assert.equal(installSiteDisabledExplainer({doc}), assist, 'one explainer per document');
  assist.stop();
});

test('a two-key confirmation explains Confirm with live steps for both keys and the slider', () => {
  const doc = fakeDocument();
  const [, twoKey] = siteReasonProviders({doc, tr: text => text});
  const first = {selected: true}, second = {selected: false}, slider = {value: '0'};
  const panel = {querySelectorAll: selector => (selector === 'md-switch' ? [first, second] : []), querySelector: () => slider, parentElement: null};
  const confirm = {parentElement: panel};
  const [reason] = twoKey[1](confirm);
  assert.match(reason.text, /both keys are on and the slider is fully right/);
  assert.deepEqual(reason.steps.map(step => step.done), [true, false, false]);
  assert.deepEqual(twoKey[1]({parentElement: {querySelectorAll: () => [], querySelector: () => null, parentElement: null}}), [], 'an ordinary button is left to the other providers');
});

test('the release download explains itself with the page\'s own current reason', () => {
  const doc = fakeDocument();
  const help = new FakeElement('p', doc); help.textContent = 'Direct download stays disabled until a published normal release with a checksummed installer is available.'; doc.byId.set('download-help', help);
  const [download] = siteReasonProviders({doc, tr: text => text});
  assert.equal(download[0], '#preview-download');
  const [reason] = download[1](new FakeElement('md-filled-button', doc));
  assert.equal(reason.text, help.textContent);
  assert.equal(reason.steps[1].action.label, 'Open the release list');
});

test('every website pointer to Website preferences carries quick entries or a specific exemption', () => {
  for (const pointer of SITE_SETTING_POINTERS) {
    if (pointer.exempt) { assert.ok(pointer.exempt.length > 40, pointer.id); assert.deepEqual(pointer.entries, []); continue; }
    assert.ok(pointer.anchor, pointer.id);
    for (const id of pointer.entries) assert.ok(SITE_QUICK_ENTRIES[id], id);
  }
  // The entries write the same visitor settings as Website preferences and the command palette.
  const foundation = read('docs/site/site-foundation.js');
  for (const entry of Object.values(SITE_QUICK_ENTRIES)) assert.match(foundation, new RegExp(`\\['${entry.settingKey}','`), entry.settingKey);
  assert.match(read('docs/site/modern-pages.mjs'), /id="open-preferences"/, 'the settings page pointer the first entry follows exists');
});

test('quick entry writers validate before saving and write through the visitor settings store', () => {
  const updates = [];
  const writers = createSiteSettingWriters({store: {update: (patch, reason) => updates.push([patch, reason])}});
  assert.deepEqual(writers.language('yue'), {ok: true});
  assert.deepEqual(writers.language('fr'), {ok: false, reason: 'invalid-value'});
  assert.deepEqual(writers.theme('dark'), {ok: true});
  assert.deepEqual(writers.emoji('yes'), {ok: false, reason: 'invalid-enabled'});
  assert.deepEqual(writers.emoji(true), {ok: true});
  assert.deepEqual(updates, [[{language: 'yue'}, 'website preference changed'], [{theme: 'dark'}, 'website preference changed'], [{emoji: true}, 'website preference changed']]);
});

test('the website and its workspace install the explainer, the quick entries and the queues', () => {
  const foundation = read('docs/site/site-foundation.js'), workspace = read('docs/site/workspace.js');
  assert.match(foundation, /installSiteDisabledExplainer\(\{doc:document/);
  assert.match(foundation, /mountSiteQuickAdds\(\{doc:document,settings:visitorPersonalization/);
  assert.match(workspace, /installSiteDisabledExplainer\(\{doc:document/);
  assert.match(workspace, /mountApiMachine\(roots\.get\('api-machine'\),\{browser:true,request:createBrowserApiHost[^\n]*getLanguage:\(\)=>language,queue:apiQueue,/);
  assert.match(workspace, /mountSiteBuilder\(roots\.get\('site-builder'\),\{queue:siteQueue/);
  for (const file of ['src/renderer/features/site-builder/index.js', 'src/renderer/features/api-machine/index.js']) {
    const source = read(file);
    assert.match(source, /if \(state\.busy\) \{\n      if \(queued\) \{ const entry = queue\.enqueue/, `${file} queues instead of ignoring a press while busy`);
    assert.deepEqual(source.match(/disabled: state\.busy\b/g), ['disabled: state.busy'], `${file}: only edits that must wait (busyOnly) stay greyed out while a job runs`);
    assert.match(source, /const busyOnly = \(\) => \(\{disabled: state\.busy, why:/);
    assert.match(source, /queue\?\.ended\?\.\(failed\)/);
  }
  const css = read('docs/site/site-assist.css');
  for (const rule of ['.disabled-explainer{position:fixed', '.site-action-queue{', '.site-quick-add-row', '[data-look=plain] .disabled-explainer', 'prefers-reduced-motion:reduce']) assert.ok(css.includes(rule), rule);
});

test('the browser workspace uses the same vendored dockview build and dock workspace as the desktop', () => {
  const workspace = read('docs/site/workspace.js'), build = read('scripts/build-site-workspace.mjs'), dock = read('src/renderer/features/shell/dock-workspace.js');
  assert.match(workspace, /import \{mountDockWorkspace\} from '\.\.\/\.\.\/src\/renderer\/features\/shell\/dock-workspace\.js'/);
  assert.match(workspace, /dockWorkspace:options=>websiteDock\(options,roots\)/);
  assert.match(workspace, /person:'website-workspace',details:false,firstGroup:false,fallback:'documentation'/);
  assert.match(workspace, /function activate\(id\)\{[^\n]*if\(foundation\?\.dock\)return;/, 'with the dock, panels decide which pages show');
  assert.match(dock, /from '\.\.\/\.\.\/vendor\/dockview\/dockview-core\.mjs'/);
  assert.match(build, /\\\.\(\?:m\?js\|css\)\$/, 'the workspace bundle copies the .mjs dockview build');
  assert.match(build, /'src\/renderer\/features\/shell\/dock-workspace\.css','docs\/site\/site-assist\.css'/);
  assert.match(build, /copyFile\(path\.join\(root,'src\/renderer\/vendor\/dockview\/dockview\.css'\),path\.join\(cache,'dist\/vendor\/dockview\/dockview\.css'\)\)/);
  assert.match(read('docs/site/workspace.html'), /<link rel="stylesheet" href="vendor\/dockview\/dockview\.css">/);
  assert.match(dock, /if \(!details \|\| compact \|\| detailsClosed/);
  assert.match(dock, /DOCK_COMMANDS\.filter\(\(\[id\]\) => details \|\| id !== 'details'\)/);
  // Every workspace tab the strip had before is still defined.
  for (const id of ['documentation', 'connection', 'personalization', 'access', 'changelog', 'converter', 'ollama', 'api-machine', 'site-builder', 'status']) assert.match(workspace, new RegExp(`\\['${id}','`), id);
});
