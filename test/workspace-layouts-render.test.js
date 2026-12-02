// Source + synthetic fixture only. No live vault, hardware, provider, or packaged Windows build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startShellServer, launchBrowser, openShellPage } from './helpers/shell-fixture.js';

const GROUPS = 'mfe-main-workspace .dock-root .dv-groupview';
const groupCount = (page, op, n) => page.waitForFunction(([selector, op, n]) => {
  const count = [...document.querySelectorAll(selector)].filter(group => { const b = group.getBoundingClientRect(); return b.width > 0 && b.height > 0; }).length;
  return op === '>' ? count > n : op === '<' ? count < n : count === n;
}, [GROUPS, op, n]);

test('the saved layouts action is reachable in the catalog and restores a named arrangement after reload', async t => {
  const executablePath = process.env.MFE_TEST_BROWSER_EXECUTABLE;
  const browser = executablePath
    ? await (await import('playwright')).chromium.launch({executablePath})
    : await launchBrowser();
  if (!browser) { t.skip('no Chromium-family browser could be launched'); return; }
  const server = await startShellServer();
  t.after(async () => { await browser.close(); await server.close(); });
  const {page, errors, close} = await openShellPage({browser, origin: server.origin, width: 1440, height: 900});
  t.after(close);
  page.setDefaultTimeout(8000);
  const dialog = page.locator('md-dialog.dock-layouts');
  // The docked workspace answers the catalog's Saved workspace layouts entry with its own Layouts dialog.
  const openLayouts = async () => {
    await page.locator('mfe-main-workspace .dock-root').waitFor({state: 'visible'});
    await page.evaluate(() => { const shell = document.querySelector('mfe-workspace-shell'); shell.openNewTab(shell.newButton); });
    const entry = page.locator('mfe-new-tab-catalog md-list-item').filter({hasText: 'Saved workspace layouts'});
    await entry.waitFor({state: 'attached'});
    // The catalog lists it among the workspace actions; choosing it opens the docked workspace's Layouts dialog.
    await entry.evaluate(node => node.click());
    await page.waitForFunction(() => document.querySelector('md-dialog.dock-layouts')?.open === true);
  };
  const closeLayouts = async () => {
    await dialog.locator('.dock-dialog-close').click();
    await page.waitForFunction(() => document.querySelector('md-dialog.dock-layouts')?.open !== true);
  };
  await page.locator('mfe-main-workspace .dock-root').waitFor({state: 'visible'});
  const count = () => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(group => { const b = group.getBoundingClientRect(); return b.width > 0 && b.height > 0; }).length, GROUPS);
  const standard = await count();
  await page.evaluate(() => document.querySelector('mfe-workspace-shell').activate('help'));
  await page.locator('#view-help').waitFor({state: 'visible'});
  await page.keyboard.press('Alt+Shift+N');
  await groupCount(page, '>', standard);
  const split = await count();
  await openLayouts();
  await dialog.locator('.dock-layout-name input').fill('Research');
  await dialog.locator('md-filled-button').filter({hasText: 'Save this layout'}).click();
  await dialog.locator('.dock-layout-row').filter({hasText: 'Research'}).waitFor();
  await closeLayouts();
  await page.reload();
  await openLayouts();
  await dialog.locator('.dock-layout-reset').click();
  // Reset returns to the standard arrangement, which has fewer groups than the saved split.
  await groupCount(page, '<', split);
  await dialog.locator('.dock-layout-restore').filter({hasText: 'Restore'}).first().click();
  await groupCount(page, '=', split);
  assert.equal(await page.locator('#view-help').isVisible(), true);
  assert.deepEqual(errors, []);
});
