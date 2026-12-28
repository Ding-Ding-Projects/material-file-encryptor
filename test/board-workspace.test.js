import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/renderer/features/shell/board-workspace.css');
const html = read('src/renderer/index.html');
const {HELP_DRAWINGS, mountBoardWorkspace} = await import('../src/renderer/features/shell/board-workspace.js');
const {handDriveArtToHeader, motionAllowed, HANDOFF_NAME} = await import('../src/renderer/features/home-dashboard/art-handoff.js');

/** Splits a stylesheet into [selector, body] rules, looking inside @media and @container blocks too. */
function rules(source) {
  const out = [];
  const walk = text => {
    let depth = 0, start = 0, head = '';
    for (let index = 0; index < text.length; index++) {
      const char = text[index];
      if (char === '{') { if (depth === 0) head = text.slice(start, index).trim(); depth++; if (depth === 1) start = index + 1; }
      else if (char === '}') {
        depth--;
        if (depth === 0) { const body = text.slice(start, index); if (head.startsWith('@')) walk(body); else out.push([head, body]); start = index + 1; head = ''; }
      }
    }
  };
  walk(source.replace(/\/\*[\s\S]*?\*\//g, ''));
  return out;
}

test('the board workspace sheet loads before the clear layout sheet', () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]);
  assert.ok(links.indexOf('features/shell/board-workspace.css') > 0);
  assert.ok(links.indexOf('features/shell/board-workspace.css') < links.indexOf('features/shell/clear-layout.css'));
});

test('the sheet keeps to the rules: motion tokens only, no inline style attributes, no literal curves', () => {
  assert.doesNotMatch(css, /cubic-bezier\(/);
  assert.doesNotMatch(css, /transition[^;}]*\b(?:ease|ease-in|ease-out|ease-in-out|linear)\b/);
  for (const file of ['src/renderer/features/shell/board-workspace.js', 'src/renderer/features/home-dashboard/art-handoff.js'])
    assert.doesNotMatch(read(file), /setAttribute\(\s*['"]style['"]|\.style\.cssText|innerHTML|insertAdjacentHTML/, file);
});

test('every hover and focus rule has a transition on the same element', () => {
  const topLevel = selector => { const parts = []; let depth = 0, from = 0; for (let index = 0; index < selector.length; index++) { if ('(['.includes(selector[index])) depth++; else if (')]'.includes(selector[index])) depth--; else if (selector[index] === ',' && depth === 0) { parts.push(selector.slice(from, index)); from = index + 1; } } parts.push(selector.slice(from)); return parts.map(part => part.trim()).filter(Boolean); };
  // The element that changes is the end of the selector, without its state: the last two parts, so a button in one place
  // and a button in another are not mistaken for each other.
  const subject = part => part.replace(/:(?:hover|active|focus-visible|focus-within)(?::not\([^)]*\))?/g, '').replace(/\s*>\s*/g, '>').split(/\s+/).filter(Boolean).slice(-2).join(' ');
  const all = rules(css);
  const real = body => /transition\s*:\s*(?!none)/.test(body);
  const covered = new Set(all.filter(([, body]) => real(body)).flatMap(([selector]) => topLevel(selector)).map(subject));
  const missing = [];
  for (const [selector, body] of all) {
    if (real(body) || /^::view-transition/.test(selector)) continue;
    for (const part of topLevel(selector)) if (/:(?:hover|focus-visible)/.test(part) && !covered.has(subject(part))) missing.push(part);
  }
  assert.deepEqual(missing.filter(part => !/^:root/.test(part)), []);
});

test('reduced motion, motion off and low stimulation stop every moving part', () => {
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[^]*?\.help-art \.art-part\{animation:none!important\}/);
  for (const state of ['motion=off', 'motion=reduced', 'low-stimulation=true']) assert.ok(css.includes(`data-${state}`), state);
  assert.match(css, /::view-transition-group\(\*\)/);
  assert.match(css, /@media \(forced-colors:active\)/);
});

test('the file table keeps every existing column and control reachable', () => {
  const hidden = rules(css).filter(([, body]) => /display:none/.test(body)).map(([selector]) => selector);
  // Parts and Modified fold away in a narrow card (the value stays in the details pane), and in the narrow touch layout the
  // availability pill drops its "Availability:" label because the pill says it itself. Nothing else is hidden.
  assert.deepEqual(hidden.filter(selector => /#drive-content/.test(selector)).sort(), [':root[data-max560] #drive-content #file-list>tr>td.availability::before', '#drive-content th.parts,#drive-content td.parts', '#drive-content th:nth-child(5),#drive-content td:nth-child(5)'].sort());
  for (const id of ['new-button', 'import-button', 'open-button', 'export-button', 'copy-path-button', 'share-button', 'offline-button', 'release-button', 'delete-button', 'delete-without-recycle-button', 'resplit-button', 'sync-button', 'lock-button', 'backup-now-button', 'more-button', 'selection-label']) assert.ok(html.includes(`id="${id}"`), id);
  // Icon-only buttons keep their text for assistive technology: it is clipped, never hidden or removed.
  assert.match(css, /clip:rect\(0 0 0 0\)/);
  assert.doesNotMatch(css, /selection-toolbar[^{]*>span[^{]*\{[^}]*display:none/);
});

test('the floating command pill sits after the table and the transfers strip', () => {
  const order = selector => Number(/order:(\d+)/.exec(rules(css).find(([head]) => head === selector)?.[1] ?? '')?.[1]);
  assert.ok(order('#drive-content .drive-center>.selection-toolbar') > order('#drive-content .drive-center>.transfers-strip'));
  assert.ok(order('#drive-content .drive-center>.transfers-strip') > order('#drive-content .drive-center>.table-region'));
});

test('Help has one drawing for each of its steps', () => {
  const help = /<mfe-content-panel id="view-help"[\s\S]*?<\/mfe-content-panel>/.exec(html)[0];
  const steps = (/<ol>([\s\S]*?)<\/ol>/.exec(help)[1].match(/<li>/g) || []).length;
  assert.equal(HELP_DRAWINGS.length, steps);
  class Node { constructor(name) { this.name = name; this.attributes = {}; this.children = []; this.style = {setProperty() {}}; } setAttribute(key, value) { this.attributes[key] = value; } append(...nodes) { this.children.push(...nodes); } }
  const doc = {createElementNS: (namespace, name) => new Node(name)};
  for (const draw of HELP_DRAWINGS) { const nodes = draw(doc); assert.ok(nodes.length >= 2); assert.ok(nodes.every(node => node instanceof Node)); }
});

test('the Help page and the documentation pages are linked by real buttons, in both languages', () => {
  const source = read('src/renderer/features/shell/board-workspace.js');
  for (const id of ['help', 'documentation', 'changelog']) assert.ok(source.includes(`id: '${id}'`), id);
  assert.match(source, /\['How it works', '運作方式'\]/);
  assert.match(source, /\['What is new', '新功能'\]/);
});

test('mounting without the pages present does nothing and can be torn down', () => {
  const doc = {getElementById: () => null, createElement: () => ({dataset: {}, addEventListener() {}, append() {}, setAttribute() {}, remove() {}})};
  const mounted = mountBoardWorkspace({doc});
  mounted.setLanguage();
  mounted.destroy();
});

function fakeDoc({motion = 'expressive', lowStimulation = 'false', transitions = true, reduceQuery = false, target = {style: {}}} = {}) {
  const events = [];
  const doc = {
    documentElement: {dataset: {motion, lowStimulation}},
    defaultView: {matchMedia: () => ({matches: reduceQuery})},
    querySelector: selector => selector === '.page-intro-art' ? target : null
  };
  if (transitions) doc.startViewTransition = update => { events.push('start'); const finished = Promise.resolve(update()).then(() => events.push('updated')); return {finished, ready: Promise.resolve()}; };
  return {doc, events, target};
}

test('opening a drive hands the card picture to the header and removes both names afterwards', async () => {
  const {doc, events, target} = fakeDoc();
  const source = {style: {}};
  let opened = 0;
  await handDriveArtToHeader(doc, source, () => { opened++; events.push('open:' + source.style.viewTransitionName); });
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(opened, 1);
  assert.deepEqual(events.slice(0, 2), ['start', 'open:']);
  assert.equal(source.style.viewTransitionName, '');
  assert.equal(target.style.viewTransitionName, '');
  assert.equal(HANDOFF_NAME, 'drive-art');
});

test('the card picture is named while the old state is captured and the header picture while the new one is', async () => {
  const seen = [];
  const target = {style: {}};
  const source = {style: {}};
  const doc = {documentElement: {dataset: {}}, defaultView: {matchMedia: () => ({matches: false})}, querySelector: () => target};
  doc.startViewTransition = update => {
    seen.push(['old', source.style.viewTransitionName, target.style.viewTransitionName || '']);
    const finished = Promise.resolve(update()).then(() => seen.push(['new', source.style.viewTransitionName, target.style.viewTransitionName]));
    return {finished, ready: Promise.resolve()};
  };
  await handDriveArtToHeader(doc, source, () => {});
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.deepEqual(seen, [['old', 'drive-art', ''], ['new', '', 'drive-art']]);
});

test('with motion off, reduced or unsupported the drive simply opens, once, with no transition', async () => {
  for (const setup of [{motion: 'off'}, {motion: 'reduced'}, {lowStimulation: 'true'}, {reduceQuery: true}, {transitions: false}]) {
    const {doc, events} = fakeDoc(setup);
    let opened = 0;
    await handDriveArtToHeader(doc, {style: {}}, () => { opened++; });
    assert.equal(opened, 1, JSON.stringify(setup));
    assert.deepEqual(events, [], JSON.stringify(setup));
  }
  assert.equal(motionAllowed(fakeDoc().doc), true);
  assert.equal(motionAllowed(fakeDoc({motion: 'off'}).doc), false);
});

test('a drive that fails to open does not leave a name behind or throw out of the click', async () => {
  const {doc, target} = fakeDoc();
  const source = {style: {}};
  await handDriveArtToHeader(doc, source, () => { throw new Error('mount failed'); });
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(source.style.viewTransitionName, '');
  assert.equal(target.style.viewTransitionName, '');
});

test('Home claims its main action for the page header', () => {
  const home = read('src/renderer/features/home-dashboard/index.js');
  assert.match(home, /id: 'home-backup-all', class: 'button', 'data-header-action': ''/);
  assert.match(home, /doc\.dispatchEvent\(new Event\('mfe:header-action'\)\)/);
  assert.match(read('src/renderer/features/shell/index.js'), /id:'view-home',class:'home-view'/);
});

test('Files search is a pill without an inner outline, and Details keeps the board look when the dock holds it', () => {
  const css = fs.readFileSync(new URL('../src/renderer/features/living-vault/living-vault.css', import.meta.url), 'utf8');
  assert.match(css, /#drive-content \.path-bar mfe-search\{[^}]*--md-outlined-text-field-outline-width:0px/);
  assert.match(css, /\.dock-details #inspector\{margin:0;border:0;border-radius:28px/);
  assert.match(css, /inspector-actions>\.inspector-action:first-child:not\(\[disabled\]\)/, 'Open is the filled main action');
  const chrome = fs.readFileSync(new URL('../src/renderer/features/shell/workspace-chrome.js', import.meta.url), 'utf8');
  assert.match(chrome, /name\.textContent = file \? shown\.name/, 'Details names the file, its folder goes beneath');
});

test('at phone width the Files toolbar is one row: search, then Filter, Sort and Details as icons with their names kept', () => {
  const css = fs.readFileSync(new URL('../src/renderer/features/living-vault/living-vault.css', import.meta.url), 'utf8');
  assert.match(css, /:root\[data-max560\] #drive-content \.path-bar\{flex-wrap:nowrap/);
  assert.match(css, /:root\[data-max560\] #drive-content \.path-bar>#breadcrumb,:root\[data-max560\] #drive-content \.path-bar>#file-count\{display:none\}/);
  assert.match(css, /md-text-button>span:not\(\[slot\]\):not\(:has\(svg\)\)\{position:absolute;width:1px/, 'labels are hidden visually, never removed, and icons stay');
});

test('in a narrow docked group the file name keeps its room: availability steps aside and the size column shrinks', () => {
  const css = fs.readFileSync(new URL('../src/renderer/features/living-vault/living-vault.css', import.meta.url), 'utf8');
  assert.match(css, /@container \(max-width:520px\)\{#drive-content thead th:nth-child\(3\),#drive-content #file-list td\.availability\{display:none\}/);
  assert.match(css, /#drive-content thead th:nth-child\(2\)\{width:calc\(100% - 116px\)\}/, 'the fixed table gives the name the rest of the row');
});

test('each Home drive card has the Open folder split button: storage folder at once, all three from the arrow', () => {
  const home = fs.readFileSync(new URL('../src/renderer/features/home-dashboard/index.js', import.meta.url), 'utf8');
  assert.match(home, /class: 'home-folder-split', role: 'group'/);
  assert.match(home, /onclick: \(\) => hooks\.openFolder\(session\.sessionId, 'storage'\)/);
  assert.match(home, /'aria-haspopup': 'menu'[^\n]*openDriveFolderMenu/);
});
