import test from 'node:test';
import assert from 'node:assert/strict';
import {startShellServer, launchBrowser, openShellPage} from './helpers/shell-fixture.js';

// History, Recycle Bin and Available offline as their boards draw them, with the selection commands the boards add.
test('History lays out as its board and restores every selected version after one confirmation', {timeout: 90000}, async t => {
  const browser = await launchBrowser();
  if (!browser) { t.skip('no Chromium-family browser could be launched'); return; }
  const server = await startShellServer();
  t.after(async () => { await browser.close(); await server.close(); });
  const {page, errors, close} = await openShellPage({browser, origin: server.origin, width: 1440, height: 900, colorScheme: 'dark'});
  t.after(close);
  page.setDefaultTimeout(10000);
  await page.evaluate(() => {
    window.__restored = [];
    const rows = [
      {id: 'v3', entryId: 'e', path: 'Notes.md', timestampUtc: '2026-12-04T08:40:00Z', length: 12000, isAvailable: true},
      {id: 'v2', entryId: 'e', path: 'Notes.md', timestampUtc: '2026-12-02T11:02:00Z', length: 11000, isAvailable: true},
      {id: 'v1', entryId: 'e', path: 'Notes.md', timestampUtc: '2026-11-21T08:02:00Z', length: 4000, isAvailable: false}
    ];
    window.drive.history = async () => structuredClone(rows);
    window.drive.restoreVersion = async id => { window.__restored.push(id); return window.testState; };
  });
  await page.locator('mfe-navigation-rail [data-destination="history"]').click();
  const view = page.locator('#view-history');
  await page.locator('#view-history[data-archive-state=ready]').waitFor();
  // The board's two cards: the timeline card (id kept for the retention controls) and the list card.
  await view.locator('#history-side #history-retention').waitFor({state: 'attached'});
  assert.equal(await view.locator('.archive-dots .archive-dot').count(), 3);
  assert.equal(await view.locator('.archive-dots .archive-dot.is-large').count(), 1);
  const list = view.locator('.archive-list-card');
  assert.equal(await list.locator('#history-list tr').count(), 3);
  assert.match(await list.locator('.archive-foot-text').textContent(), /Showing 3 versions · 0 selected/);
  // A timeline dot selects that version, as the row radio does.
  await view.locator('.archive-dots .archive-dot').first().click();
  await page.locator('[data-history-details][data-version-id=v1]').waitFor();
  // Restore selected stays off until available versions are ticked, then restores each one.
  const restore = list.locator('[data-archive-action=restore]');
  assert.equal(await restore.evaluate(node => node.disabled), true);
  for (const id of ['v3', 'v2']) await list.locator(`[data-history-version=${id}] [data-bulk]`).click();
  assert.match(await list.locator('.archive-foot-text').textContent(), /2 selected/);
  assert.equal(await restore.evaluate(node => node.disabled), false);
  await restore.click();
  const dialog = page.locator('md-dialog[data-destructive-id="desktop.restore-version"]');
  await dialog.waitFor();
  assert.deepEqual(await page.evaluate(() => window.__restored), [], 'nothing is restored before the confirmation');
  const keys = dialog.locator('md-switch');
  await keys.nth(0).click(); await keys.nth(1).click();
  await dialog.locator('md-slider input').first().focus(); await page.keyboard.press('End');
  await dialog.getByRole('button', {name: 'Confirm', exact: true}).click();
  await page.waitForFunction(() => window.__restored.length === 2);
  assert.deepEqual(await page.evaluate(() => window.__restored), ['v3', 'v2']);
  assert.deepEqual(errors, []);
});

test('Available offline offers Remove offline copy for the ticked kept files behind the registered confirmation', {timeout: 90000}, async t => {
  const browser = await launchBrowser();
  if (!browser) { t.skip('no Chromium-family browser could be launched'); return; }
  const server = await startShellServer();
  t.after(async () => { await browser.close(); await server.close(); });
  const {page, errors, close} = await openShellPage({browser, origin: server.origin, width: 1440, height: 900, colorScheme: 'dark'});
  t.after(close);
  page.setDefaultTimeout(10000);
  await page.evaluate(() => { window.__released = []; window.drive.releaseOffline = async id => { window.__released.push(id); return window.testState; }; });
  await page.locator('mfe-navigation-rail [data-destination="offline"]').click();
  const bulk = page.locator('#offline-release');
  await page.locator('#file-list .row-release').first().waitFor();
  // Each kept row's release button is an icon button with its accessible name.
  assert.equal(await page.locator('#file-list .row-release').first().getAttribute('title'), 'Remove offline copy');
  assert.equal(await page.locator('#file-list .row-release').first().textContent(), '', 'the release button is an icon button');
  assert.equal(await bulk.evaluate(node => node.disabled), true);
  await page.locator('#offline-select-all').click();
  assert.equal(await bulk.evaluate(node => node.disabled), false);
  await bulk.click();
  const dialog = page.locator('md-dialog[data-destructive-id="desktop.release-offline-copy"]');
  await dialog.waitFor();
  await dialog.getByRole('button', {name: 'Emergency exit', exact: true}).click();
  await dialog.waitFor({state: 'detached'});
  assert.deepEqual(await page.evaluate(() => window.__released), [], 'leaving the confirmation releases nothing');
  assert.deepEqual(errors, []);
});
