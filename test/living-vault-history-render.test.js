import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createServer} from 'node:http';
import {openRendererBrowser,serveRendererFixture} from '../scripts/test-renderer-browser.mjs';
import {rendererFeatureFixtureScript} from './helpers/renderer-feature-fixture.js';

test('History board keeps real timeline selection, guarded restore and retention usable',{timeout:60000},async t=>{
 const executable=process.env.CHROMIUM_PATH||(process.platform==='linux'?'/usr/bin/chromium':null);
 if(executable)try{await fs.access(executable);}catch{return t.skip('Set CHROMIUM_PATH to an installed Chromium executable.');}
 const server=createServer(serveRendererFixture);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  const url=`http://127.0.0.1:${server.address().port}/`;
  browser=await openRendererBrowser(url);
  const page=browser.page, errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.setViewportSize({width:1280,height:860});
  await page.route(u=>u.origin!==new URL(url).origin,route=>route.abort());
  await page.addInitScript({content:rendererFeatureFixtureScript(featureFixture=>{
   const rows=[
    {id:'v3',entryId:'entry',path:'Design notes.md',timestampUtc:'2026-11-25T18:42:00Z',length:4240,isAvailable:true},
    {id:'v2',entryId:'entry',path:'Design notes.md',timestampUtc:'2026-11-18T17:21:00Z',length:4096,isAvailable:false}
   ];
   const state={sessionId:'history',driveName:'Design vault',driveLetter:'M:',locked:false,mounted:true,storageDir:'C:\\Synthetic',cacheDir:'C:\\SyntheticCache',files:[],driver:{available:true},sync:{running:false},defaults:{cacheDir:'C:\\SyntheticCache',driveLetter:'O:'}};
   window.historyFixtureCalls=[];
   window.drive={...featureFixture.bridge,status:async()=>structuredClone(state),onStatus:()=>()=>{},
    history:async()=>structuredClone(rows),recycled:async()=>[],
    restoreVersion:async id=>{window.historyFixtureCalls.push(id);return {ok:true};}};
  })});
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
  const skip=page.getByText('Skip setup',{exact:true});
  await skip.waitFor();await skip.click();await skip.waitFor({state:'hidden'});
  await page.locator('mfe-navigation-rail [data-destination="history"]').click();
  const activity=page.getByRole('region',{name:'Version activity',exact:true}),care=page.getByRole('region',{name:'File history',exact:true});
  await activity.waitFor();await care.locator('#history-retention').waitFor();
  await page.locator('#view-history[data-archive-state=ready]').waitFor();
  assert.equal(await activity.getByRole('table').count(),1);
  assert.equal(await activity.locator('#history-list tr').count(),2);
  assert.equal(await activity.locator('.history-timeline').isVisible(),true);
  const chosen=activity.locator('[data-history-version=v3] [data-history-select]');
  await chosen.focus();await page.keyboard.press('Enter');
  const details=page.locator('[data-history-details][data-version-id=v3]');
  await details.waitFor();
  assert.deepEqual(await page.evaluate(()=>window.historyFixtureCalls),[]);
  await details.locator('[data-history-restore-selected]').click();
  const dialog=page.locator('md-dialog[data-destructive-id="desktop.restore-version"]');
  await dialog.waitFor();
  assert.deepEqual(await page.evaluate(()=>window.historyFixtureCalls),[]);
  await dialog.getByRole('button',{name:'Emergency exit',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(()=>window.historyFixtureCalls),[]);
  const unavailable=activity.locator('[data-history-version=v2] [data-archive-restore]');
  assert.equal(await unavailable.evaluate(node=>node.disabled),true);
  await activity.locator('[data-history-version=v3] [data-archive-restore]').click();
  await dialog.waitFor();
  const confirm=dialog.getByRole('button',{name:'Confirm',exact:true}), keys=dialog.locator('md-switch'), slider=dialog.locator('md-slider');
  assert.equal(await confirm.evaluate(node=>node.disabled),true);
  await keys.nth(0).click();
  assert.equal(await slider.evaluate(node=>node.disabled),true);
  await keys.nth(1).click();await slider.locator('input').first().focus();await page.keyboard.press('End');
  assert.equal(await slider.evaluate(node=>node.value),100);
  await confirm.click();
  await page.waitForFunction(()=>window.historyFixtureCalls.length===1);
  assert.deepEqual(await page.evaluate(()=>window.historyFixtureCalls),['v3']);
  await page.setViewportSize({width:390,height:820});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await activity.locator('[data-history-version=v3]').evaluate(node=>getComputedStyle(node).display),'grid');
  assert.equal(await activity.getByRole('table').count(),1,'compact grid retains accessibility table role');
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
