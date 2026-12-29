import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { openRendererBrowser, serveRendererFixture } from '../scripts/test-renderer-browser.mjs';
import { DEFAULT_AUTO_BACKUP } from '../src/main/auto-backup/settings.js';

// Use the shipped settings module, Material controls and stylesheet order. Only the service is a fixture.
test('Backup settings distinguish task registration from preference and keep retention fields separate', {timeout: 90000}, async t => {
  const html = readFileSync(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  const styles = html.match(/<link rel="stylesheet"[^>]+>/g).join('');
  const server = createServer((request, response) => {
    if (request.url !== '/') return serveRendererFixture(request, response);
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end('<!doctype html><meta charset="utf-8">' + styles + '<main id="view-settings"></main>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await openRendererBrowser(url);
  t.after(() => browser.close());
  const page = browser.page;
  page.setDefaultTimeout(5000);
  await page.goto(url);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(async settings => {
    await import('/shared/surface/material.js');
    const { mountSettingsLayout } = await import('/renderer/features/settings-layout/index.js');
    window.current = { signedIn: false, noticeRequired: true, settings };
    window.changes = [];
    window.language = 'en';
    window.layout = mountSettingsLayout(document.querySelector('#view-settings'), {
      getLanguage: () => window.language, getBackupStatus: async () => window.current,
      backupService: { async update(patch) {
        window.changes.push(patch);
        if (window.rejectSave) throw Error('Registration unavailable.');
        window.current = { ...window.current, settings: { ...window.current.settings, ...patch },
          background: { active: Boolean(patch.whileClosed) } };
        return window.current;
      } }
    });
  }, DEFAULT_AUTO_BACKUP);
  const toggle = page.locator('#settings-backup-whileClosed');
  const selected = () => toggle.evaluate(el => el.selected);
  const disabled = () => toggle.evaluate(el => el.disabled);
  const refresh = patch => page.evaluate(async patch => {
    const previous = document.querySelector('#settings-backup-whileClosed');
    Object.assign(window.current, patch);
    window.layout.select('backup');
    await new Promise(requestAnimationFrame);
    if (previous.isConnected) throw Error('Backup status did not refresh.');
  }, patch);
  assert.equal(await disabled(), true);
  await refresh({signedIn: true});
  assert.equal(await disabled(), true);
  const ready = {...DEFAULT_AUTO_BACKUP, noticeAcknowledged: true};
  await refresh({noticeRequired: false, settings: {...ready, enabled: false}});
  assert.equal(await disabled(), true);
  await refresh({settings: ready});
  assert.equal(await disabled(), false);
  await toggle.click();
  assert.equal(await selected(), true);
  assert.match(await page.locator('#backup-settings').textContent(), /scheduled task is active/);
  await refresh({signedIn: false, background: {active: false}});
  assert.match(await page.locator('#backup-settings').textContent(), /scheduled task is inactive/);
  assert.equal(await disabled(), false);
  await toggle.click();
  assert.equal(await selected(), false);
  await refresh({signedIn: true});
  await page.evaluate(() => {window.rejectSave = true;});
  await toggle.click();
  assert.equal(await selected(), false);
  assert.equal(await page.locator('#backup-settings [role="alert"]').textContent(), 'Registration unavailable.');
  assert.deepEqual(await page.evaluate(() => window.changes), [{whileClosed:true}, {whileClosed:false}, {whileClosed:true}]);
  await page.evaluate(() => {window.rejectSave = false;});
  const daily = page.locator('#settings-retention-keepDaily input');
  await daily.fill('12');
  await daily.press('Tab');
  assert.deepEqual(await page.evaluate(() => window.changes.at(-1)), {retention:{keepLatest:10, keepDaily:12, keepWeekly:8}});
  assert.equal(await page.locator('.retention-fields output').textContent(), '30 max per drive');
  await daily.fill('');
  await daily.press('Tab');
  assert.equal(await page.locator('#settings-backup-message').textContent(), 'Enter a whole number from 0 to 60.');
  assert.equal(await daily.inputValue(), '12');
  assert.equal(await page.evaluate(() => window.changes.length), 4);
  for (const width of [1180, 360]) {
    await page.setViewportSize({width, height:width === 360 ? 480 : 850});
    for (const theme of ['light', 'dark']) for (const language of ['en', 'yue', 'bilingual']) {
      await page.evaluate(theme => {document.documentElement.dataset.theme = theme;}, theme);
      await page.evaluate(language => {
        for (const max of [560,839]) document.documentElement.toggleAttribute('data-max' + max, innerWidth <= max);
        window.language = language;
        window.layout.setLanguage();
      }, language);
      const metrics = await page.locator('.retention-row').evaluate(async row => {
        await document.fonts.ready;
        await new Promise(requestAnimationFrame);
        const bounds = el => el.getBoundingClientRect();
        const controls = [...row.querySelectorAll('.retention-option,output')];
        const rects = controls.map(bounds);
        return {
          labels: controls.filter(el => el.matches('label') &&
            el.querySelector('span').textContent === el.querySelector('md-outlined-text-field').getAttribute('aria-label')).length,
          contained: rects.every(r => r.left >= bounds(row).left && r.right <= bounds(row).right && r.width > 0 && r.top >= bounds(row.querySelector('.setting-copy')).bottom),
          separate: rects.every((r,i) => rects.slice(i+1).every(s => s.top >= r.bottom || s.left >= r.right)),
          max: controls.at(-1).textContent
        };
      });
      const {max, ...layout} = metrics;
      assert.deepEqual(layout, {labels:3, contained:true, separate:true}, language + ' at ' + width);
      assert.match(max, /30/);
      if (process.env.MFE_BACKUP_RENDERER_EVIDENCE) {
        const path = process.env.MFE_BACKUP_RENDERER_EVIDENCE + '/retention-' + theme + '-' + language + '-' + width + '.png';
        await page.locator('.retention-row').screenshot({path});
      }
    }
  }
});
