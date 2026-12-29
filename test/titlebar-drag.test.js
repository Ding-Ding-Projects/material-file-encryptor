import assert from 'node:assert/strict';
import test from 'node:test';
import {launchBrowser, openShellPage, startShellServer} from './helpers/shell-fixture.js';

// Chromium exposes the computed regions. Actual non-client dragging needs the native desktop build.
test('the caption includes empty toolbar space while title controls keep pointer input', async t => {
  const browser = await launchBrowser();
  if (!browser) return t.skip('A browser is needed for the caption fixture');
  t.after(() => browser.close());
  const server = await startShellServer();
  t.after(server.close);
  const {page,errors} = await openShellPage({browser, origin:server.origin, width:1440, height:850, areas:true});
  for (const width of [1440, 840, 561, 501, 500, 360]) {
    await page.setViewportSize({width, height:width === 360 ? 480 : 850});
    await page.waitForFunction(w => document.documentElement.hasAttribute('data-max560') === (w <= 560)
      && document.documentElement.hasAttribute('data-max839') === (w <= 839), width);
    const check = await page.evaluate(() => {
      const bar = document.querySelector('mfe-titlebar');
      const top = bar.querySelector('mfe-top-bar');
      const region = node => getComputedStyle(node).getPropertyValue('app-region');
      const handles = [bar, bar.querySelector('.window-brand'), bar.querySelector('.brand-name'),
        bar.querySelector('.window-brand [data-icon]'), bar.querySelector('.titlebar-tools'), top];
      const buttons = [...bar.querySelectorAll('[data-window], #bandwidth-limiter-button, #help-mode-toggle, #accessibility-button, #drive-switcher'),
        ...top.shadowRoot.querySelectorAll('.search, md-icon-button')];
      const visible = buttons.filter(node => node.getBoundingClientRect().width > 0);
      const outside = visible.filter(node => {
        const rect = node.getBoundingClientRect();
        return rect.left < -1 || rect.right > innerWidth + 1 || rect.bottom > bar.getBoundingClientRect().bottom + 1;
      });
      return {
        draggable: handles.every(node => region(node) === 'drag'),
        interactive: visible.every(node => region(node) === 'no-drag'),
        windowButtons: visible.filter(node => node.hasAttribute('data-window')).length,
        outside: outside.map(node => node.dataset.window || node.id || node.className),
        freeCaption: bar.querySelector('.window-controls').getBoundingClientRect().left -
          bar.querySelector('#drive-switcher').getBoundingClientRect().right
      };
    });
    assert.equal(check.draggable, true, String(width));
    assert.equal(check.interactive, true, String(width));
    assert.equal(check.windowButtons, 3, String(width));
    assert.deepEqual(check.outside, [], String(width));
    if (width <= 500) assert.ok(check.freeCaption >= 40, String(width));
  }
  await page.locator('mfe-top-bar .drawer').click();
  await page.locator('.navigation-drawer-close').waitFor({state:'visible'});
  assert.deepEqual(errors, []);
});
