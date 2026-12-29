// The working rows the context menu boards added to the real menus: search filtering with the pattern builder button,
// Pin to Quick access (listed on Home), the Motion quick setting, and the tab menu's colour, strip edge and close rows.
// These run the source renderer with the stubbed bridge in a Chromium-family browser; they are not installed-app evidence.
import test from 'node:test';
import assert from 'node:assert/strict';

const {startShellServer, launchBrowser, openShellPage} = await import('./helpers/shell-fixture.js');
const browser = await launchBrowser();
const skip = browser ? false : 'no Chromium-family browser could be launched';
const hosting = skip ? null : await startShellServer();
const INIT = `try{localStorage.setItem('mfe.tour.v1',JSON.stringify({version:1,offered:true,tours:{}}))}catch{}`;
const open = () => openShellPage({browser, origin: hosting.origin, width: 1440, height: 1400, colorScheme: 'dark', init: INIT});

// Reads the open menu: its search label and the text of every visible row.
const menuState = page => page.evaluate(() => {
  const root = document.querySelector('mfe-context-menu')?.shadowRoot, menu = root?.querySelector('md-menu');
  if (!menu?.open) return null;
  const rows = [...menu.children].filter(node => node.matches?.('md-menu-item,.quick-row') && node.getBoundingClientRect().height > 0);
  return {search: root.querySelector('mfe-search')?.getAttribute('label'), rows: rows.map(node => (node.getAttribute('aria-label') || node.textContent || '').trim())};
});
const waitMenu = page => page.waitForFunction(() => document.querySelector('mfe-context-menu')?.shadowRoot?.querySelector('md-menu')?.open === true, null, {timeout: 10000});
const clickRow = (page, label, selector = 'md-menu-item,.quick-row') => page.evaluate(([label, selector]) => {
  const menu = document.querySelector('mfe-context-menu').shadowRoot.querySelector('md-menu');
  const row = [...menu.querySelectorAll(selector)].find(node => (node.getAttribute('aria-label') || node.textContent || '').trim().startsWith(label));
  if (!row) throw new Error('No menu row ' + label);
  row.click();
}, [label, selector]);
const clickOption = (page, rowLabel, option) => page.evaluate(([rowLabel, option]) => {
  const menu = document.querySelector('mfe-context-menu').shadowRoot.querySelector('md-menu');
  const row = [...menu.querySelectorAll('.quick-row')].find(node => node.getAttribute('aria-label') === rowLabel);
  const target = row && [...row.querySelectorAll('[role=radio]')].find(node => node.getAttribute('aria-label') === option);
  if (!target) throw new Error(`No ${option} in ${rowLabel}`);
  target.click();
}, [rowLabel, option]);
const fileRow = (page, name) => page.locator('#view-drive [role="row"], #view-drive tbody tr').filter({hasText: name}).first();
const openTabMenu = async (page, name) => { await page.locator('.dv-tab .dock-tab').filter({hasText: name}).first().click({button: 'right'}); await waitMenu(page); };

test('a file menu filters as you type and keeps the pattern builder beside its search', {skip}, async () => {
  const {page, close} = await open();
  try {
    await fileRow(page, 'Meeting notes.md').waitFor({timeout: 20000});
    await fileRow(page, 'Meeting notes.md').click({button: 'right'});
    await waitMenu(page);
    const before = await menuState(page);
    assert.equal(before.search, 'Search actions');
    for (const label of ['Open', 'Export a copy…', 'Copy path', 'Keep offline', 'Pin to Quick access', 'All versions', 'Details', 'Customize', 'Delete']) assert.ok(before.rows.some(row => row.startsWith(label)), label);
    await page.keyboard.type('path');
    await page.waitForTimeout(400);
    const after = await menuState(page);
    assert.deepEqual(after.rows.filter(row => !/^Delete/.test(row)), ['Copy path'], 'only the matching row stays (a destructive row with a live shortcut may stay dimmed)');
    const toggle = await page.evaluate(() => { const search = document.querySelector('mfe-context-menu').shadowRoot.querySelector('mfe-search'); const button = search.shadowRoot.querySelector('.regex-toggle'); button.click(); return {label: button.getAttribute('aria-label'), expanded: button.getAttribute('aria-expanded'), builder: !search.shadowRoot.querySelector('.builder').hidden}; });
    assert.deepEqual(toggle, {label: 'Regex builder', expanded: 'true', builder: true});
  } finally { await close(); }
});

test('Pin to Quick access is a real switch: it persists and Home lists the file with Unpin', {skip}, async () => {
  const {page, close} = await open();
  try {
    await fileRow(page, 'Meeting notes.md').waitFor({timeout: 20000});
    await fileRow(page, 'Meeting notes.md').click({button: 'right'});
    await waitMenu(page);
    await clickRow(page, 'Pin to Quick access', '.quick-row');
    await page.waitForTimeout(300);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mfe.quick-access.v1')));
    assert.deepEqual(stored.items.map(item => [item.sessionId, item.fileId, item.path]), [['main', 'f7', 'Meeting notes.md']]);
    assert.equal(await page.evaluate(() => [...document.querySelector('mfe-context-menu').shadowRoot.querySelectorAll('.quick-row')].find(row => row.getAttribute('aria-label') === 'Pin to Quick access')?.getAttribute('aria-checked')), 'true', 'the menu stays open and shows the new state');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { const shell = document.querySelector('mfe-workspace-shell'); shell?.openHome?.(); });
    await page.locator('mfe-navigation-rail [data-destination="home"]').first().click().catch(() => {});
    const row = page.locator('.home-quick-access-row').filter({hasText: 'Meeting notes.md'});
    await row.waitFor({timeout: 10000});
    await row.getByRole('button', {name: /Unpin/}).click();
    await page.waitForFunction(() => !document.querySelector('.home-quick-access-row'));
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mfe.quick-access.v1')).items), []);
  } finally { await close(); }
});

test('the workspace Motion row writes the Personalization Motion preference', {skip}, async () => {
  const {page, close} = await open();
  try {
    await fileRow(page, 'Meeting notes.md').waitFor({timeout: 20000});
    const point = await page.evaluate(() => { const root = document.querySelector('mfe-main-workspace'), box = root.getBoundingClientRect(); for (let y = box.bottom - 24; y > box.top + 120; y -= 16) for (let x = box.left + box.width / 2; x < box.right - 24; x += 24) { const hit = document.elementFromPoint(x, y); if (hit && root.contains(hit) && !hit.closest('button,input,[role=tab],[role=row],tr,table,mfe-data-table,[data-file-id],md-list-item,md-text-button,md-filled-button,md-outlined-button,md-icon-button,md-outlined-text-field,md-switch,md-slider')) return {x, y}; } return null; });
    assert.ok(point, 'there is empty workspace space to right-click');
    await page.mouse.click(point.x, point.y, {button: 'right'});
    await waitMenu(page);
    const state = await menuState(page);
    assert.equal(state.search, 'Search settings and actions');
    for (const label of ['Theme', 'Row density', 'Text size', 'High contrast', 'Sound effects', 'Sound volume', 'Motion', 'New drive…', 'Settings']) assert.ok(state.rows.some(row => row.startsWith(label)), label);
    await clickOption(page, 'Motion', 'Reduced');
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'reduced');
    const saved = await page.evaluate(() => Object.entries(localStorage).map(([, value]) => value).some(value => /"motion":"reduced"/.test(value)));
    assert.ok(saved, 'the Motion choice is saved with the local settings');
    await clickOption(page, 'Motion', 'System');
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'system');
  } finally { await close(); }
});

test('the tab menu colours the tab, moves the tab strip edge and closes others or tabs to the right', {skip}, async () => {
  const {page, close} = await open();
  try {
    await page.locator('.dv-tab .dock-tab').filter({hasText: 'My drive'}).first().waitFor({timeout: 20000});
    await openTabMenu(page, 'My drive');
    const state = await menuState(page);
    assert.equal(state.search, 'Search tab actions');
    for (const label of ['Pin tab', 'Lock tab', 'Move into group', 'Tab colour', 'Tab dock edge', 'Close', 'Close others', 'Close to the right', 'Restore closed tab', 'Arrange', 'Customize']) assert.ok(state.rows.some(row => row.startsWith(label)), label);
    // Tab colour: chosen in the menu, drawn on the tab and kept for the next start.
    await clickOption(page, 'Tab colour', 'Blue');
    await page.waitForFunction(() => document.querySelector('.dock-tab[data-tab-id="drive"]')?.dataset.tabColour === 'blue');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mfe.tab-colours.v1'))), {version: 1, tabs: {drive: 'blue'}});
    // Tab dock edge: the group's tab strip moves through dockview's header position.
    await clickOption(page, 'Tab dock edge', 'Right');
    await page.waitForFunction(() => document.querySelector('.dock-tab[data-tab-id="drive"]')?.closest('.dv-groupview-header-right'), null, {timeout: 5000});
    assert.equal(await page.evaluate(() => Boolean(document.querySelector('.dock-tab[data-tab-id="drive"]').closest('.dv-groupview-header-right'))), true, 'the strip of this group moved to the right edge');
    assert.ok(await page.evaluate(() => Object.values(localStorage).some(value => /"headerPosition":"right"/.test(value))), 'the edge is saved with the layout');
    await clickOption(page, 'Tab dock edge', 'Top');
    await page.waitForFunction(() => document.querySelector('.dock-tab[data-tab-id="drive"]')?.closest('.dv-groupview-header-top'), null, {timeout: 5000});
    // Close others: every other closable tab in the group goes; My drive stays.
    const before = await page.evaluate(() => [...document.querySelectorAll('.dock-tab')].map(tab => tab.dataset.tabId));
    await clickRow(page, 'Close others');
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => [...document.querySelectorAll('.dock-tab')].map(tab => tab.dataset.tabId));
    assert.ok(after.includes('drive'));
    assert.ok(after.length < before.length, 'other tabs in the group were closed');
  } finally { await close(); }
});

test('custom and rainbow colours persist independently and honour reduced motion', {skip}, async () => {
  const {page, close} = await open();
  try {
    const tab = page.locator('.dock-tab[data-tab-id="drive"]').first();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mfe.tab-colours.v1')).tabs);
    await openTabMenu(page, 'My drive');
    await clickRow(page, 'Custom colour');
    const editor = page.locator('dialog.tab-colour-editor');
    await editor.waitFor({timeout: 10000});
    const entry = editor.locator('md-outlined-text-field').first();
    assert.equal(await entry.evaluate(field => field.label), 'Color entry');
    const change = value => entry.evaluate((field, value) => {
      field.value = value;
      field.dispatchEvent(new Event('change', {bubbles:true}));
    }, value);
    const apply = () => editor.locator('md-text-button').filter({hasText:'Apply color'}).first().click({timeout:10000});
    await change('#f2c14380');
    await apply();
    await page.waitForFunction(() => document.querySelector('.dock-tab[data-tab-id="drive"]')?.dataset.tabColour === '#f2c14380');
    assert.equal(await tab.evaluate(el => el.style.getPropertyValue('--tab-ink')), '#f2c14380');
    await change('bad-colour');
    await apply();
    assert.equal(await entry.evaluate(field => field.error), true);
    assert.equal((await saved()).drive, '#f2c14380');
    await page.keyboard.press('Escape');
    await editor.waitFor({state:'detached'});
    await openTabMenu(page, 'History');
    await clickRow(page, 'Rainbow');
    const rainbow = page.locator('.dock-tab[data-tab-id="history"][data-tab-colour="rainbow"]').first();
    await rainbow.waitFor({state:'attached'});
    assert.deepEqual(await saved(), {drive:'#f2c14380', history:'rainbow'});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await rainbow.waitFor({state:'attached'});
    assert.equal(await rainbow.evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.match(await rainbow.evaluate(el => getComputedStyle(el,'::before').backgroundImage), /linear-gradient/);
    assert.equal(await tab.getAttribute('data-tab-colour'), '#f2c14380');
    await openTabMenu(page, 'My drive');
    await clickOption(page, 'Tab colour', 'Default');
    assert.deepEqual(await saved(), {history:'rainbow'});
  } finally { await close(); }
});

test.after(async () => { await hosting?.close(); await browser?.close(); });
