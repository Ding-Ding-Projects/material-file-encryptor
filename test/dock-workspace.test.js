// The docked workspace: its saved layouts, the tab model it follows, and its source rules. The rendered checks run
// the source renderer with the stubbed bridge in a Chromium-family browser; they are not installed-application evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDockStore, readLayout, layoutRects, dropCell, wantedPanels, DETAILS_PANEL} from '../src/renderer/features/shell/dock-layouts.js';
import {createSurfaceModel} from '../src/shared/surface/model.js';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const memory = () => { const data = new Map(); return {data, getItem: key => data.has(key) ? data.get(key) : null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key)}; };
const leaf = (id, views, extra = {}) => ({type: 'leaf', data: {id, views, activeView: views[0]}, size: 500, ...extra});
const layout = (extra = {}) => ({
  grid: {root: {type: 'branch', data: [leaf('1', ['drive', 'history']), leaf('2', [DETAILS_PANEL])]}, width: 1000, height: 700, orientation: 'HORIZONTAL'},
  panels: {drive: {id: 'drive', contentComponent: 'view', title: 'My drive'}, history: {id: 'history', contentComponent: 'view', title: 'History'}, [DETAILS_PANEL]: {id: DETAILS_PANEL, contentComponent: 'view', title: 'Details'}},
  activeGroup: '1', ...extra
});

test('a readable layout keeps only its grid, floating groups and panels', () => {
  const clean = readLayout({...layout(), popoutGroups: [{data: {}}], edgeGroups: {left: 1}, floatingGroups: [{data: {id: '3', views: ['settings']}, position: {top: 10, left: 20, width: 300, height: 200}}]});
  assert.deepEqual(Object.keys(clean.panels), ['drive', 'history', DETAILS_PANEL, 'settings']);
  assert.equal(clean.popoutGroups, undefined); assert.equal(clean.edgeGroups, undefined);
  assert.equal(clean.grid.root.data[0].data.tabGroups, undefined, 'tab groups come from the tab model, not the saved layout');
  assert.equal(clean.panels.settings.contentComponent, 'view');
});

test('an unreadable layout is refused: a page twice, no grid, no pages, a bad id', () => {
  const twice = layout(); twice.grid.root.data[1].data.views = ['drive'];
  for (const bad of [twice, {}, {grid: {root: {type: 'leaf'}, orientation: 'HORIZONTAL'}}, {...layout(), grid: {...layout().grid, root: {type: 'branch', data: [leaf('1', [DETAILS_PANEL])]}}}, {...layout(), grid: {...layout().grid, root: {type: 'branch', data: [leaf('1', [''])]}}}])
    assert.throws(() => readLayout(bad), /Unreadable layout/);
});

test('the last layout is saved per person and restored', () => {
  const storage = memory();
  const store = createDockStore({storage, person: 'ana'});
  assert.deepEqual(store.readLast(), {seeded: false, layout: null, detailsClosed: false});
  assert.ok(store.writeLast({layout: readLayout(layout()), detailsClosed: true}));
  const again = createDockStore({storage, person: 'ana'}).readLast();
  assert.equal(again.seeded, true); assert.equal(again.detailsClosed, true);
  assert.deepEqual(Object.keys(again.layout.panels), ['drive', 'history', DETAILS_PANEL]);
  assert.equal(createDockStore({storage, person: 'ben'}).readLast().layout, null, 'another person has a layout of their own');
});

test('an unreadable saved layout is kept aside, the default is used, and the reason is reported', () => {
  const storage = memory(), store = createDockStore({storage});
  storage.setItem(store.keys.last, '{"version":1,"layout":{"grid":"broken"}}');
  const result = store.readLast();
  assert.equal(result.layout, null);
  assert.match(store.problem.reason, /Unreadable layout/);
  assert.equal(storage.getItem(store.keys.last), null);
  const aside = store.unreadable();
  assert.equal(aside.length, 1); assert.equal(aside[0].kind, 'last'); assert.match(aside[0].raw, /broken/);
  storage.setItem(store.keys.last, 'not json');
  store.readLast();
  assert.equal(store.unreadable().length, 2, 'every unreadable copy is kept, not replaced');
});

test('named layouts save, replace by name, refuse when full, remove, and set aside a broken row', () => {
  const storage = memory(), store = createDockStore({storage});
  assert.equal(store.save('  ', layout()).reason, 'name');
  assert.deepEqual(store.save('Everyday', layout()), {ok: true, name: 'Everyday', replaced: false});
  assert.equal(store.save('Everyday', layout()).replaced, true);
  assert.deepEqual(store.list().map(row => row.name), ['Everyday']);
  for (let index = 1; index < 24; index++) assert.ok(store.save('Layout ' + index, layout()).ok);
  assert.equal(store.save('One too many', layout()).reason, 'full', 'a full list refuses instead of dropping a layout');
  assert.ok(store.remove('Layout 3')); assert.equal(store.remove('Layout 3'), false);
  const rows = JSON.parse(storage.getItem(store.keys.named)); rows.push({name: 'Broken', layout: {grid: 1}});
  storage.setItem(store.keys.named, JSON.stringify(rows));
  assert.equal(store.list().length, 23);
  assert.ok(store.unreadable().some(row => row.kind === 'named' && /Broken/.test(row.raw)));
  assert.equal(JSON.parse(storage.getItem(store.keys.named)).length, 23, 'the broken row leaves the list only after it was kept aside');
});

test('a layout drawing follows the group sizes and puts floating groups last', () => {
  const rects = layoutRects(readLayout({...layout(), floatingGroups: [{data: {id: '9', views: ['settings']}, position: {top: 70, right: 100, width: 300, height: 350}}]}));
  assert.equal(rects.length, 3);
  assert.deepEqual(rects.slice(0, 2).map(rect => [rect.x, rect.width]), [[0, .5], [.5, .5]]);
  assert.equal(rects[2].floating, true); assert.equal(rects[2].x, .6); assert.equal(rects[2].y, .1);
  const hidden = layout(); hidden.grid.root.data[1].visible = false;
  assert.deepEqual(layoutRects(readLayout(hidden)).map(rect => rect.width), [1], 'a group set aside takes no room');
});

test('the five drop places: each outer band splits, the middle joins', () => {
  assert.equal(dropCell(500, 10, 1000, 600), 'top');
  assert.equal(dropCell(500, 590, 1000, 600), 'bottom');
  assert.equal(dropCell(10, 300, 1000, 600), 'left');
  assert.equal(dropCell(990, 300, 1000, 600), 'right');
  assert.equal(dropCell(500, 300, 1000, 600), 'center');
});

test('the dock shows the kept tabs in model order, plus the open page as a passing tab', () => {
  const state = {tabs: [{id: 'drive'}, {id: 'history'}, {id: 'settings'}], stripTabIds: ['history', 'drive', 'gone'], activeTabId: 'settings'};
  assert.deepEqual(wantedPanels(state), {ids: ['drive', 'history', 'settings'], passing: 'settings'});
  assert.deepEqual(wantedPanels({...state, activeTabId: 'drive'}), {ids: ['drive', 'history'], passing: null});
});

test('the tab model locks tabs, keeps the order the dock gives, and colours groups', () => {
  const storage = memory();
  const model = createSurfaceModel({storage, tabs: [{id: 'a', label: 'A'}]});
  for (const id of ['b', 'c', 'd']) model.openTab({id, label: id.toUpperCase()});
  model.addToStrip(['a', 'b', 'c']);
  assert.ok(model.lockTab('b'));
  assert.equal(model.closeTab('b'), false, 'a locked tab refuses to close');
  assert.equal(model.removeFromStrip('b'), false, 'and refuses to leave the strip');
  assert.deepEqual(model.closeTabs(['b', 'c']), ['c']);
  assert.ok(model.lockTab('b', false)); assert.ok(model.closeTab('b'));
  model.openTab({id: 'b', label: 'B'}); model.openTab({id: 'c', label: 'C'});
  assert.ok(model.orderTabs(['c', 'a']));
  assert.deepEqual(model.getState().tabs.map(tab => tab.id), ['c', 'd', 'b', 'a'], 'c and a swap places; the others keep theirs');
  assert.equal(model.orderTabs(['c', 'a']), false, 'an unchanged order is not written again');
  model.createGroup({id: 'g', label: 'Keep safe', color: 'teal', collapsed: true});
  assert.deepEqual(model.getState().groups[0], {id: 'g', label: 'Keep safe', collapsed: true, color: 'teal'});
  assert.ok(model.colorGroup('g', 'Not a colour!'));
  assert.equal(model.getState().groups[0].color, undefined);
  model.lockTab('a');
  const restored = createSurfaceModel({storage, tabs: [{id: 'a', label: 'A'}]}).getState();
  assert.deepEqual(restored.lockedTabIds, ['a'], 'locks survive a restart');
});

test('the dock follows the page rules: no inline styles, no injected style elements, motion tokens only, popouts off', () => {
  const sources = ['dock-workspace.js', 'dock-dialogs.js', 'dock-layouts.js', 'dock-icons.js'].map(name => read('src/renderer/features/shell/' + name)).join('\n');
  assert.doesNotMatch(sources, /setAttribute\(\s*['"]style['"]|cssText|createElement\(\s*['"]style['"]|insertAdjacentHTML|innerHTML|\bstyle=/);
  assert.doesNotMatch(sources, /addPopoutGroup|popout/i, 'popout windows would need an injected style element');
  assert.match(sources, /positionAnchor/, 'pages are placed over panels, never moved into them');
  assert.doesNotMatch(sources, /\.appendChild\(view\)|panelElement\.append\(view/);
  const css = read('src/renderer/features/shell/dock-workspace.css');
  assert.doesNotMatch(css, /cubic-bezier/, 'easing comes from the motion tokens');
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /\[data-motion=off\],\[data-motion=reduced\],\[data-low-stimulation=true\]/);
  for (const [, selector] of css.matchAll(/([^{}]+):hover\{/g)) assert.ok(css.includes(selector.trim() + '{') || /transition/.test(css.slice(css.indexOf(selector.trim()), css.indexOf(selector.trim() + ':hover'))), selector);
  const html = read('src/renderer/index.html');
  assert.ok(html.indexOf('vendor/dockview/dockview.css') < html.indexOf('features/shell/dock-workspace.css'));
  assert.ok(html.indexOf('features/shell/dock-workspace.css') < html.indexOf('features/shell/clear-layout.css'));
});

test('the workspace keeps working without the dock', () => {
  const index = read('src/renderer/features/shell/index.js');
  assert.match(index, /catch\(error\)\{dock=null;shell\.dock=null;console\.error\('The docked workspace could not be created\. The plain workspace stays open\.'/);
  const shell = read('src/shared/surface/workspace-shell.js');
  assert.match(shell, /if\(this\.dock\)\{this\.dock\.sync\(\);return;\}/);
});

// ---------- rendered checks ----------
const {startShellServer, launchBrowser, openShellPage} = await import('./helpers/shell-fixture.js');
const browser = await launchBrowser();
const skip = browser ? false : 'no Chromium-family browser could be launched';
const hosting = skip ? null : await startShellServer();
const open = (options = {}) => openShellPage({browser, origin: hosting.origin, width: 1280, height: 800, ...options});
const tabsByGroup = page => page.evaluate(() => [...document.querySelectorAll('#workspace-dock .dv-groupview')].map(group => [...group.querySelectorAll('.dv-tab[data-dock-tab]')].map(tab => tab.dataset.dockTab + (tab.classList.contains('dv-active-tab') ? '*' : ''))));
const shown = page => page.evaluate(() => [...document.querySelectorAll('mfe-main-workspace > .view:not([hidden]), mfe-main-workspace > .home-view:not([hidden])')].map(view => view.id || view.className));

test('the dock follows the tab model and every page stays the same element', {skip}, async () => {
  const {page, errors, close} = await open();
  await page.waitForSelector('#workspace-dock .dv-tab[data-dock-tab="drive"]');
  const before = await page.evaluate(() => { window.__drive = document.getElementById('view-drive'); window.__inspector = document.getElementById('inspector'); return document.getElementById('view-drive').parentElement.localName; });
  assert.equal(before, 'mfe-main-workspace');
  const groups = await tabsByGroup(page);
  assert.ok(groups[0].includes('drive*'), JSON.stringify(groups));
  assert.ok(groups.some(group => group.includes('mfe-details*')), 'Details is a docked panel of its own');
  const strip = await page.evaluate(() => JSON.parse(localStorage.getItem('mfe.surface.tabs.v1')).stripTabIds);
  for (const id of strip) assert.ok(groups.flat().some(tab => tab.startsWith(id)), id + ' is a dock tab');
  await page.locator('mfe-navigation-rail md-text-button[data-destination="settings"]').click();
  await page.waitForTimeout(400);
  assert.ok((await tabsByGroup(page)).flat().includes('settings*'), 'an opened page shows as a passing tab');
  assert.deepEqual(await shown(page), ['view-settings']);
  await page.locator('#workspace-dock .dv-tab[data-dock-tab="history"]').click({position: {x: 24, y: 20}});
  await page.waitForTimeout(400);
  assert.ok(!(await tabsByGroup(page)).flat().some(tab => tab.startsWith('settings')), 'the passing tab leaves when another page opens');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('mfe.surface.tabs.v1')).activeTabId), 'history');
  await page.keyboard.press('Alt+Shift+N');
  await page.waitForTimeout(500);
  const split = await tabsByGroup(page);
  assert.ok(split.some(group => group.length === 1 && group[0] === 'history*'), JSON.stringify(split));
  await page.locator('#workspace-dock .dv-tab[data-dock-tab="drive"]').click({position: {x: 24, y: 20}});
  await page.waitForTimeout(400);
  const both = await shown(page);
  assert.ok(both.includes('view-drive') && both.includes('view-history'), 'both groups show their pages side by side: ' + both);
  const same = await page.evaluate(() => window.__drive === document.getElementById('view-drive') && window.__drive.parentElement.localName === 'mfe-main-workspace' && window.__inspector === document.getElementById('inspector'));
  assert.ok(same, 'pages are never replaced or moved into the dock');
  // A draft survives moving its page: type into the file search, move My drive to its own group, then float it.
  await page.locator('mfe-search[scope="drive-files"] input').first().click();
  await page.keyboard.type('quarterly draft');
  await page.locator('#workspace-dock .dv-tab[data-dock-tab="drive"]').click({position: {x: 24, y: 20}});
  await page.keyboard.press('Alt+Shift+J');
  await page.waitForTimeout(500);
  await page.keyboard.press('Alt+Shift+F');
  await page.waitForTimeout(600);
  assert.ok((await tabsByGroup(page)).some(group => group.length === 1 && group[0] === 'drive*'), 'My drive moved to a group of its own');
  assert.equal(await page.evaluate(() => document.querySelector('mfe-search[scope="drive-files"]').shadowRoot.querySelector('md-outlined-text-field').value), 'quarterly draft', 'the typed text is still there');
  assert.ok(await page.evaluate(() => window.__drive === document.getElementById('view-drive')));
  assert.deepEqual(errors, []);
  await close();
});

test('Home paints above the dock panel that owns it, not under it', {skip}, async () => {
  const {page, errors, close} = await open();
  await page.waitForSelector('#workspace-dock .dv-tab[data-dock-tab="drive"]');
  await page.locator('mfe-navigation-rail md-text-button[data-destination="home"]').click();
  await page.waitForTimeout(500);
  const hit = await page.evaluate(() => {
    const view = document.getElementById('view-home'), box = view.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + Math.min(box.height / 2, 120));
    return {inside: view.contains(top), afterDock: Boolean(document.getElementById('workspace-dock').compareDocumentPosition(view) & Node.DOCUMENT_POSITION_FOLLOWING)};
  });
  assert.ok(hit.afterDock, 'Home follows the dock in the document');
  assert.ok(hit.inside, 'the point in the middle of Home belongs to Home');
  assert.deepEqual(errors, []);
  await close();
});

test('the layout is saved, restored after a reload, reset with undo, and a broken one is set aside', {skip}, async () => {
  const {page, close} = await open();
  await page.waitForSelector('#workspace-dock .dv-tab[data-dock-tab="history"]');
  await page.locator('#workspace-dock .dv-tab[data-dock-tab="history"]').click({position: {x: 24, y: 20}});
  await page.keyboard.press('Alt+Shift+N');
  await page.waitForTimeout(700);
  const split = await tabsByGroup(page);
  await page.reload();
  await page.waitForSelector('#workspace-dock .dv-tab[data-dock-tab="history"]');
  await page.waitForTimeout(600);
  // The fixture's setup guide may open again on a reload; it arrives as a passing tab and is not part of the layout.
  const kept = groups => groups.map(group => group.map(tab => tab.replace('*', '')).filter(tab => tab !== 'onboarding').sort());
  assert.deepEqual(kept(await tabsByGroup(page)), kept(split), 'the arrangement survives a reload');
  await page.keyboard.press('Alt+Shift+Y');
  await page.locator('.dock-layouts .dock-layout-reset').click();
  await page.waitForTimeout(500);
  const reset = await tabsByGroup(page);
  assert.ok(reset.some(group => group.includes('history') || group.includes('history*')) && reset.length === 2, 'Reset puts every page back in one group beside Details: ' + JSON.stringify(reset));
  await page.locator('.dock-layouts .dock-layout-undo').click();
  await page.waitForTimeout(500);
  assert.ok((await tabsByGroup(page)).some(group => group.length === 1 && group[0].startsWith('history')), 'Undo brings the split back');
  // Written before the page starts, because leaving the old page saves its own layout on the way out.
  await page.addInitScript(() => { if (sessionStorage.getItem('dock-broken')) return; sessionStorage.setItem('dock-broken', '1'); localStorage.setItem('mfe.dock.v1:default', '{"version":1,"layout":{"grid":{"root":"nonsense"}}}'); });
  await page.reload();
  await page.waitForSelector('#workspace-dock .dv-tab[data-dock-tab="drive"]');
  await page.waitForTimeout(600);
  assert.match(await page.locator('.dock-snack').innerText(), /could not be read/);
  assert.equal((await tabsByGroup(page)).length, 2, 'the default layout opens');
  assert.match(await page.evaluate(() => localStorage.getItem('mfe.dock.v1:default:unreadable')), /nonsense/, 'the unreadable layout is kept aside');
  await close();
});

test('under 600 px every page is one group, and the tab switcher reaches every open tab', {skip}, async () => {
  const {page, errors, close} = await open({width: 360, height: 740});
  await page.waitForSelector('#workspace-dock[data-compact]');
  assert.equal(await page.locator('#workspace-dock .dv-groupview').count(), 1);
  const ids = await page.evaluate(() => [...document.querySelectorAll('#workspace-dock .dv-tab[data-dock-tab]')].map(tab => tab.dataset.dockTab));
  await page.locator('.dock-switch').click();
  await page.waitForSelector('.dock-switcher .dock-row-go');
  const rows = await page.locator('.dock-switcher .dock-row-name').allInnerTexts();
  assert.ok(rows.length >= ids.length, `${rows.length} rows for ${ids.length} tabs`);
  assert.ok(rows.includes('Details'), 'Details is reachable as a sheet');
  const sizes = await page.evaluate(() => ({scroll: document.documentElement.scrollWidth, inner: innerWidth}));
  assert.ok(sizes.scroll <= sizes.inner, JSON.stringify(sizes));
  await page.keyboard.press('Escape');
  await page.setViewportSize({width: 1280, height: 800});
  await page.waitForTimeout(700);
  assert.equal(await page.locator('#workspace-dock[data-compact]').count(), 0, 'widening restores the wide layout');
  assert.ok(await page.locator('#workspace-dock .dv-groupview').count() >= 2);
  assert.deepEqual(errors, []);
  await close();
});

test('when the dock cannot be created the plain workspace stays, with its tabs', {skip}, async () => {
  const {page, errors, close} = await open({init: `(()=>{const real=CSS.supports.bind(CSS);CSS.supports=(...args)=>/position-anchor/.test(args.join(' '))?false:real(...args);})()`});
  assert.equal(await page.locator('#workspace-dock').count(), 0);
  assert.equal(await page.locator('mfe-main-workspace[data-docked]').count(), 0);
  assert.ok(await page.locator('#view-drive').isVisible(), 'never a blank window');
  assert.deepEqual(errors, []);
  await close();
});

test.after(async () => { await browser?.close(); await hosting?.close(); });

test('a locked drive docks its drive details and shows the unlock card with its lock badge', {skip}, async () => {
  const {page, errors, close} = await open();
  await page.waitForSelector('#workspace-dock .dv-tab[data-dock-tab="drive"]');
  await page.evaluate(() => window.drive.selectSession('s3'));
  await page.waitForTimeout(800);
  const seen = await page.evaluate(() => ({
    docked: Boolean(document.querySelector('.dock-details > .drive-list-details')),
    detailsShown: !document.querySelector('.dock-details').hidden,
    hero: !document.querySelector('.drive-lock-hero').hidden,
    badge: document.querySelectorAll('.drive-lock-hero .drive-lock-badge').length,
    form: Boolean(document.querySelector('.drive-lock-form #unlock-card')),
    title: document.querySelector('.page-intro-title').textContent,
    purpose: document.querySelector('.page-intro-purpose').textContent
  }));
  assert.deepEqual(seen, {docked: true, detailsShown: true, hero: true, badge: 1, form: true, title: 'Tax records', purpose: 'Locked. Unlock it to see what is inside.'});
  await page.evaluate(() => window.drive.selectSession('main'));
  await page.waitForTimeout(800);
  const back = await page.evaluate(() => ({list: document.querySelector('.drive-list-details').parentElement.closest('.dock-details') === null, inspector: Boolean(document.querySelector('.dock-details > #inspector'))}));
  assert.deepEqual(back, {list: true, inspector: true}, 'an unlocked drive returns the file details to the panel');
  assert.deepEqual(errors, []);
  await close();
});

test('the tab switcher shows each page with its own icon, as the Docked workspace board draws the rows', async () => {
  const {PAGE_ICONS, DOCK_ICON_NAMES} = await import('../src/renderer/features/shell/dock-icons.js');
  for (const id of ['drive', 'offline', 'history', 'recycle', 'storage', 'split-storage', DETAILS_PANEL]) assert.ok(DOCK_ICON_NAMES.includes(PAGE_ICONS[id]), id);
  assert.match(read('src/renderer/features/shell/dock-dialogs.js'), /dockIcon\(row\.active \? 'check' : \(PAGE_ICONS\[row\.id\] \|\| 'page'\)\)/);
});
