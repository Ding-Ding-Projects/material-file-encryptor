import test from 'node:test';
import assert from 'node:assert/strict';
import {launchBrowser, openShellPage, startShellServer} from './helpers/shell-fixture.js';

// The default layout in a real page: the Areas rail, one Area's tabs, one list of drives and the menus' small glass.
let browser = null; try { browser = await launchBrowser(); } catch { browser = null; }
const skip = browser ? false : 'no browser is installed for page tests';

test('the default layout: nine Areas, one Area of tabs and one list of drives', {skip}, async () => {
  const server = await startShellServer();
  try {
    const {page, errors, close} = await openShellPage({browser, origin: server.origin, width: 1440, height: 900, areas: true});
    const look = () => page.evaluate(() => {
      const seen = node => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden'; };
      const rail = document.querySelector('mfe-navigation-rail').shadowRoot;
      return {areas: [...rail.querySelectorAll('.row')].filter(seen).map(row => row.dataset.area ?? row.dataset.destination),
        tabs: [...document.querySelectorAll('#workspace-dock .dv-tab[data-dock-tab]')].filter(seen).map(tab => tab.dataset.dockTab).filter(id => id !== 'mfe-details'),
        lists: [...document.querySelectorAll('.tree-drives')].filter(seen).length, pane: seen(document.getElementById('drives-pane')), drawn: seen(document.getElementById('drive-tabs')),
        title: document.querySelector('.page-intro-title')?.textContent};
    });
    const drives = await look();
    assert.equal(drives.areas.length, 9, drives.areas.join());
    assert.deepEqual(drives.tabs.sort(), ['details', 'drive', 'history', 'offline', 'recycle']);
    assert.equal(drives.lists, 1); assert.equal(drives.pane, true); assert.equal(drives.drawn, false, 'drives are not repeated as title bar tabs');
    await page.evaluate(() => document.querySelector('mfe-navigation-rail').onActivate('settings'));
    await page.waitForTimeout(700);
    const you = await look();
    assert.ok(you.tabs.includes('settings') && you.tabs.includes('personalization') && !you.tabs.includes('drive'), you.tabs.join());
    assert.equal(you.pane, false);
    // The setting for every tab in one strip brings all of them back at once; nothing was closed.
    const all = await page.evaluate(() => { document.documentElement.dataset.tabScope = 'all'; return document.querySelectorAll('#workspace-dock .dv-tab[data-dock-tab]').length; });
    assert.ok(all > 30, `${all} tabs stay open`);
    const calm = await page.evaluate(() => { const names = ['.drives-pane', 'mfe-main-workspace', '.titlebar', '.settings-section', '.sidebar']; return names.map(name => { const node = document.querySelector(name); return node ? getComputedStyle(node).backdropFilter : 'none'; }); });
    assert.ok(calm.every(value => value === 'none'), 'resting surfaces are solid: ' + calm);
    assert.deepEqual(errors, []);
    await close();
  } finally { await server.close(); await browser.close(); }
});
