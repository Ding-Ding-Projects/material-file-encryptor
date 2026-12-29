import test from 'node:test';
import assert from 'node:assert/strict';
import {startShellServer, launchBrowser, openShellPage, shellState} from './helpers/shell-fixture.js';

test('drive rows pair Added with Modified and expose sorting in split panes', async t => {
  const browser = await launchBrowser();
  if (!browser) return t.skip('No Chromium browser');
  t.after(() => browser.close());
  const hosting = await startShellServer();
  t.after(() => hosting.close());
  const state = shellState();
  state.files[5].addedUtc = '2026-01-01T04:10:00.1234567Z';
  state.files[6].addedUtc = '2026-07-01T17:30:00Z';
  const {page, close, errors} = await openShellPage({browser, origin: hosting.origin, width: 1440, height: 900, state});
  t.after(close);
  assert.equal(await page.locator('#file-list tr[data-file-id=f6] [data-private-wording-ignore]').count(), 2);
  const header = page.locator('th[data-sort=added]');
  await header.press('Enter', {timeout: 5000});
  await page.waitForSelector('th.added[aria-sort=descending]', {timeout: 5000});
  const dates = page.locator('#file-list tr[data-file-id] td.modified + td.added');
  assert.deepEqual(await dates.allTextContents(), ['2026-07-01 13:30 EDT','2025-12-31 23:10 EST','Unknown','Unknown']);
  assert.equal(await page.locator('#file-list .folder-row .added').first().textContent(), 'Unknown');
  await header.press('Space');
  await page.waitForSelector('th.added[aria-sort=ascending]', {timeout: 5000});
  assert.equal(await dates.first().textContent(), '2025-12-31 23:10 EST');
  for (const width of [1180, 860, 360]) {
    await page.setViewportSize({width, height: 800});
    await page.waitForTimeout(400);
    assert.ok(await page.locator('#sort-button').evaluate(node => {
      const button = node.getBoundingClientRect(), pane = node.closest('.drive-center').getBoundingClientRect();
      return button.width > 0 && button.left >= pane.left && button.right <= pane.right;
    }), 'Sort available at ' + width);
    assert.ok(await dates.first().evaluate(node =>
      node.dataset.label === 'Added to drive' && node.clientWidth > 0 && node.scrollWidth <= node.clientWidth &&
      [...node.parentElement.cells].every(cell => cell.clientWidth > 0)), 'Fields available at ' + width);
  }
  assert.deepEqual(errors, []);
});
