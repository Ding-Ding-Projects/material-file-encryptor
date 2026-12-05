// The working rows and controls the Alt menu bar, toolbar dropdown and tray menu boards added to the real app: the Alt
// menus' new commands and live Motion choice, the dropdowns' checks, icons and sort order, and the tray card's tiles,
// volume slider, Ctrl+Q and filter. These run the source renderer with stubbed bridges in a Chromium-family browser;
// they are not installed-app evidence.
import test from 'node:test';
import assert from 'node:assert/strict';

const {startShellServer, launchBrowser, openShellPage} = await import('./helpers/shell-fixture.js');
const browser = await launchBrowser();
const skip = browser ? false : 'no Chromium-family browser could be launched';
const hosting = skip ? null : await startShellServer();
const INIT = `try{localStorage.setItem('mfe.tour.v1',JSON.stringify({version:1,offered:true,tours:{}}))}catch{}`;
const open = (width = 1440) => openShellPage({browser, origin: hosting.origin, width, height: 1400, colorScheme: 'dark', init: INIT});
test.after(async () => { await hosting?.close(); await browser?.close(); });

const waitMenu = page => page.waitForFunction(() => document.querySelector('mfe-context-menu')?.shadowRoot?.querySelector('md-menu')?.open === true, null, {timeout: 10000});
const menuState = page => page.evaluate(() => {
  const root = document.querySelector('mfe-context-menu').shadowRoot, menu = root.querySelector('md-menu');
  const rows = [...menu.children].filter(node => node.matches?.('md-menu-item,.quick-row') && node.getBoundingClientRect().height > 0);
  return {search: root.querySelector('mfe-search')?.getAttribute('label'), width: Math.round(menu.getBoundingClientRect().width),
    rows: rows.map(node => ({label: (node.getAttribute('aria-label') || node.textContent || '').trim(), checked: node.getAttribute('aria-checked'), icon: Boolean(node.querySelector('[slot=start] path, svg.item-icon path'))}))};
});
const clickRow = (page, label) => page.evaluate(label => {
  const menu = document.querySelector('mfe-context-menu').shadowRoot.querySelector('md-menu');
  const row = [...menu.querySelectorAll('md-menu-item')].find(node => (node.getAttribute('aria-label') || node.textContent || '').trim().startsWith(label));
  if (!row) throw new Error('No menu row ' + label);
  row.click();
}, label);
const clickOption = (page, rowLabel, option) => page.evaluate(([rowLabel, option]) => {
  const menu = document.querySelector('mfe-context-menu').shadowRoot.querySelector('md-menu');
  const row = [...menu.querySelectorAll('.quick-row')].find(node => node.getAttribute('aria-label') === rowLabel);
  const target = row && [...row.querySelectorAll('[role=radio]')].find(node => node.getAttribute('aria-label') === option || node.textContent.trim() === option);
  if (!target) throw new Error(`No ${option} in ${rowLabel}`);
  target.click();
}, [rowLabel, option]);
const altMenu = async (page, letter) => {
  await page.locator('mfe-menu-bar').first().waitFor({state: 'attached', timeout: 20000});
  await page.waitForFunction(() => document.body.innerText.includes('Meeting notes.md') || document.querySelector('.dv-tab'), null, {timeout: 20000});
  // Nothing is clicked first: a click on the window could land on a navigation item and change the page.
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press(`Alt+${letter}`);
  await waitMenu(page);
  return menuState(page);
};

test('every Alt menu opens at the board width with its filter, and the new commands are there', {skip}, async () => {
  const {page, close} = await open();
  try {
    const view = await altMenu(page, 'v');
    assert.equal(view.search, 'Filter this menu');
    assert.equal(view.width, 340);
    for (const label of ['Details panel', 'Theme', 'Row density', 'Text size', 'High contrast', 'Motion', 'Open every tab']) assert.ok(view.rows.some(row => row.label.startsWith(label)), label);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    const tools = await altMenu(page, 't');
    assert.deepEqual(tools.rows.map(row => row.label.split(/\s{2,}|,/)[0]).slice(0, 7), ['History', 'Recycle Bin', 'Local tools', 'Virtual disks', 'Virtual machines', 'Extensions', 'Settings']);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    const help = await altMenu(page, 'h');
    for (const label of ['Take a tour', 'How it works', 'Open the setup guide', 'Accessibility tools', 'Changelog', 'Help mode']) assert.ok(help.rows.some(row => row.label.startsWith(label)), label);
  } finally { await close(); }
});

test('the View menu changes Motion and opens every tab through the app itself', {skip}, async () => {
  const {page, close} = await open();
  try {
    await altMenu(page, 'v');
    await clickOption(page, 'Motion', 'Reduced');
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'reduced', null, {timeout: 5000});
    await page.keyboard.press('Escape');
    // Close the Changelog tab with its own close control, then Open every tab brings it back.
    const hasChangelog = () => page.evaluate(() => [...document.querySelectorAll('.dv-tab')].some(tab => /Changelog/.test(tab.textContent)));
    await page.evaluate(() => { const tab = [...document.querySelectorAll('.dv-tab')].find(node => /Changelog/.test(node.textContent)); const control = [...tab.querySelectorAll('*')].find(node => /^Close/.test((node.getAttribute('aria-label') || node.textContent || '').trim()) && node.children.length <= 2); control.click(); });
    await page.waitForFunction(() => ![...document.querySelectorAll('.dv-tab')].some(tab => /Changelog/.test(tab.textContent)), null, {timeout: 10000});
    assert.equal(await hasChangelog(), false);
    await altMenu(page, 'v');
    await clickRow(page, 'Open every tab');
    await page.waitForFunction(() => [...document.querySelectorAll('.dv-tab')].some(tab => /Changelog/.test(tab.textContent)), null, {timeout: 10000});
  } finally { await close(); }
});

test('Changelog and Local tools open their pages', {skip}, async () => {
  const {page, close} = await open();
  try {
    await altMenu(page, 't');
    await clickRow(page, 'Local tools');
    const active = name => page.waitForFunction(name => [...document.querySelectorAll('.dv-tab.dv-active-tab')].some(tab => tab.textContent.trim().startsWith(name)), name, {timeout: 10000});
    await active('Local tools');
    // The page settles its own focus after it opens; a menu opened before that would close as focus moves.
    await page.waitForTimeout(1000);
    await altMenu(page, 'h');
    await clickRow(page, 'Changelog');
    await active('Changelog');
  } finally { await close(); }
});

test('toolbar dropdowns show icons, check the current choice and keep the board width', {skip}, async () => {
  const {page, close} = await open();
  try {
    await page.locator('#new-button').first().click();
    await waitMenu(page);
    const created = await menuState(page);
    assert.equal(created.search, 'Filter New');
    assert.equal(created.width, 256);
    assert.deepEqual(created.rows.map(row => [row.label, row.icon]), [['Create a drive', true], ['Unlock existing drive', true], ['Import files', true]]);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.locator('#filter-button').first().click();
    await waitMenu(page);
    const filter = await menuState(page);
    assert.equal(filter.search, 'Filter availability');
    assert.deepEqual(filter.rows.map(row => row.checked), ['true', 'false', 'false']);
    await clickRow(page, 'Available offline');
    await page.locator('#filter-button').first().click();
    await waitMenu(page);
    assert.deepEqual((await menuState(page)).rows.map(row => row.checked), ['false', 'true', 'false']);
  } finally { await close(); }
});

test('the narrow-window Sort menu checks the column and its Order choice flips the direction', {skip}, async () => {
  const {page, close} = await open(540);
  try {
    await page.locator('#sort-button').first().click();
    await waitMenu(page);
    const sort = await menuState(page);
    assert.equal(sort.search, 'Filter sort options');
    assert.ok(sort.rows.find(row => row.label.startsWith('Name'))?.checked === 'true');
    assert.ok(sort.rows.some(row => row.label === 'Order'));
    await clickOption(page, 'Order', 'Descending');
    await page.waitForFunction(() => document.querySelector('#view-drive th[data-sort="name"]')?.getAttribute('aria-sort') === 'descending', null, {timeout: 5000});
  } finally { await close(); }
});

test('the drive switcher checks the drive that is open', {skip}, async () => {
  const {page, close} = await open(800);
  try {
    await page.locator('#drive-switcher').first().click();
    await waitMenu(page);
    const drives = await menuState(page);
    assert.equal(drives.search, 'Filter drives');
    assert.equal(drives.rows.filter(row => row.checked === 'true').length, 1);
    assert.match(drives.rows.find(row => row.checked === 'true').label, /Work vault/);
    assert.ok(drives.rows.at(-1).label.startsWith('Add a drive') && drives.rows.at(-1).icon);
  } finally { await close(); }
});

// The tray card page with a recording stub of its preload bridge.
async function trayPage() {
  const context = await browser.newContext({viewport: {width: 392, height: 900}, colorScheme: 'dark'});
  const page = await context.newPage();
  await page.addInitScript(() => {
    const view = {title: 'Material File Encryptor', unlocked: true, status: 'Unlocked · E:', progress: [], nonce: 'n1', origin: 'bottom', theme: 'dark',
      toggles: [{id: 'sound', label: 'Sound effects', icon: 'volume', info: 'Plays short sounds.', on: true, enabled: true}, {id: 'help', label: 'Help mode', icon: 'help', on: false, enabled: true}],
      sliders: [{id: 'volume', label: 'Sound volume', icon: 'volume', value: 60, min: 0, max: 100, step: 5, enabled: true}],
      actions: [{id: 'open', label: 'Open Material File Encryptor', icon: 'open', enabled: true, section: 0}, {id: 'backup', label: 'Back up now', icon: 'backup', enabled: true, section: 1}, {id: 'quit', label: 'Quit', icon: 'quit', detail: 'Ctrl+Q', enabled: true, section: 2}],
      footer: {icon: 'cloud_done', text: 'Every change is backed up'}};
    window.calls = [];
    window.trayCard = {view: async () => view, act: (nonce, id) => window.calls.push(['act', nonce, id]), set: (nonce, id, value) => window.calls.push(['set', nonce, id, value]), resize: () => {}, close: () => window.calls.push(['close']), onRefresh: () => () => {}};
  });
  await page.goto(hosting.origin + 'tray-card.html');
  await page.waitForSelector('.tray-action');
  return {page, close: () => context.close()};
}

test('the tray card shows the tiles, the volume slider and the status line, and its controls reach the app', {skip}, async () => {
  const {page, close} = await trayPage();
  try {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.tray-toggle')].map(node => [node.textContent.trim(), node.getAttribute('aria-checked')])), [['Sound effects', 'true'], ['Help mode', 'false']]);
    assert.equal(await page.locator('.tray-foot').textContent(), 'Every change is backed up');
    await page.locator('.tray-tile .tray-info').first().click();
    assert.equal(await page.locator('#tray-tile-note').textContent(), 'Plays short sounds.');
    await page.locator('.tray-toggle').nth(1).click();
    await page.locator('.tray-slider input').evaluate(input => { input.value = '35'; input.dispatchEvent(new Event('input')); input.dispatchEvent(new Event('change')); });
    assert.equal(await page.locator('.tray-slider output').textContent(), '35%');
    await page.locator('.tray-action').filter({hasText: 'Back up now'}).click();
    await page.keyboard.press('Control+q');
    assert.deepEqual(await page.evaluate(() => window.calls), [['act', 'n1', 'help'], ['set', 'n1', 'volume', 35], ['act', 'n1', 'backup'], ['act', 'n1', 'quit']]);
  } finally { await close(); }
});

test('filtering the tray card hides what does not match and Escape clears the filter first', {skip}, async () => {
  const {page, close} = await trayPage();
  try {
    await page.locator('mfe-search input').first().fill('back');
    await page.waitForFunction(() => document.querySelectorAll('.tray-action:not([hidden])').length === 1);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.tray-divider')].every(node => node.hidden)), true);
    assert.equal(await page.evaluate(() => document.querySelector('.tray-row').hidden), true);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelectorAll('.tray-action:not([hidden])').length === 3);
    assert.deepEqual(await page.evaluate(() => window.calls), []);
  } finally { await close(); }
});
