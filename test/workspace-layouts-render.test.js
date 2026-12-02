// Source + synthetic fixture only. No live vault, hardware, provider, or packaged Windows build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startShellServer, launchBrowser, openShellPage } from './helpers/shell-fixture.js';

test('workspace layout action is reachable in the catalog and restores a named arrangement after reload',async t=>{
  const executablePath=process.env.MFE_TEST_BROWSER_EXECUTABLE;
  const browser=executablePath
    ? await (await import('playwright')).chromium.launch({executablePath})
    : await launchBrowser();
  if(!browser){t.skip('no Chromium-family browser could be launched');return;}
  const server=await startShellServer();
  t.after(async()=>{await browser.close();await server.close();});
  const {page,errors,close}=await openShellPage({browser,origin:server.origin,width:1440,height:900});
  t.after(close);
  page.setDefaultTimeout(8000);
  const openLayouts=async()=>{
    await page.locator('mfe-workspace-shell .new-tab').click();
    await page.locator('mfe-new-tab-catalog md-list-item').filter({hasText:'Saved workspace layouts'}).click();
    await page.locator('mfe-workspace-layouts md-dialog').waitFor({state:'visible'});
  };
  await page.evaluate(()=>{
    const shell=document.querySelector('mfe-workspace-shell');
    shell.model.addToStrip(['tools','settings']);
    shell.model.activateTab('settings');
    shell.renderTabs();
  });
  await openLayouts();
  await page.locator('mfe-workspace-layouts md-outlined-text-field input').fill('Research');
  await page.locator('mfe-workspace-layouts md-filled-button').click();
  assert.match(await page.locator('mfe-workspace-layouts [role=status]').innerText(),/Layout saved/);
  await page.locator('mfe-workspace-layouts md-text-button[slot=actions]').click();
  await page.reload();
  await page.locator('mfe-workspace-shell .new-tab').waitFor();
  await page.evaluate(()=>{
    const shell=document.querySelector('mfe-workspace-shell');
    shell.model.removeFromStrip('tools');
    shell.model.activateTab('home');
    shell.renderTabs();
  });
  await openLayouts();
  await page.locator('mfe-workspace-layouts md-outlined-button').filter({hasText:'Restore'}).click();
  assert.match(await page.locator('mfe-workspace-layouts [role=status]').innerText(),/Layout restored/);
  const state=await page.evaluate(()=>document.querySelector('mfe-workspace-shell').model.getState());
  assert.ok(state.stripTabIds.includes('tools'));
  assert.equal(state.activeTabId,'settings');
  assert.deepEqual(errors,[]);
});
