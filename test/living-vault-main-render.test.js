import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createServer} from 'node:http';
import {openRendererBrowser,serveRendererFixture} from '../scripts/test-renderer-browser.mjs';
import {rendererFeatureFixtureScript} from './helpers/renderer-feature-fixture.js';

test('active drive band follows session metadata and guarded Add files uses the real import workflow',{timeout:60000},async t=>{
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
   const sessions=[{sessionId:'a',driveName:'Design vault',driveLetter:'M:',locked:false,mounted:true},{sessionId:'b',driveName:'Archive vault',driveLetter:'N:',locked:true,mounted:false}];
   let selected=0, publish=()=>{};
   const state=()=>({...sessions[selected],sessions,storageDir:'C:\\Synthetic',cacheDir:'C:\\SyntheticCache',files:[],driver:{available:true},sync:{running:false},defaults:{cacheDir:'C:\\SyntheticCache',driveLetter:'O:'}});
   window.mainFixtureCalls=[];
   window.drive={...featureFixture.bridge,status:async()=>structuredClone(state()),onStatus:fn=>{publish=fn;return()=>{};},
    selectSession:async id=>{selected=sessions.findIndex(session=>session.sessionId===id);const next=structuredClone(state());publish(next);return next;},
    chooseFiles:async()=>{window.mainFixtureCalls.push('chooseFiles');return ['C:\\SyntheticInput.txt'];},
    importFiles:async paths=>{window.mainFixtureCalls.push(['importFiles',paths]);return structuredClone(state());},
    history:async()=>[],recycled:async()=>[]};
  })});
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
  const skip=page.getByText('Skip setup',{exact:true});
  await skip.waitFor();await skip.click();await skip.waitFor({state:'hidden'});
  await page.locator('mfe-navigation-rail [data-destination="drive"]').click();
  const intro=page.locator('#page-intro');
  const avatar=intro.locator('.page-intro-drive-avatar');
  const add=intro.getByRole('button',{name:'Add files',exact:true});
  await intro.getByRole('heading',{name:'Design vault',exact:true}).waitFor();
  const firstArt=await avatar.locator('svg').evaluate(node=>node.outerHTML);
  assert.equal(await intro.getAttribute('data-drive-locked'),null);
  assert.equal(await page.locator('#import-button').count(),1,'original import remains registered');
  await add.click();
  await page.waitForFunction(()=>window.mainFixtureCalls.length===2);
  assert.deepEqual(await page.evaluate(()=>window.mainFixtureCalls),['chooseFiles',['importFiles',['C:\\SyntheticInput.txt']]]);
  await page.locator('.drive-tab[data-session-id="b"]').click();
  await intro.getByRole('heading',{name:'Archive vault',exact:true}).waitFor();
  await intro.getByText('Locked. Unlock it to see what is inside.',{exact:true}).waitFor();
  assert.equal(await avatar.locator('svg').evaluate(node=>node.outerHTML)===firstArt,false);
  assert.equal(await add.isVisible(),false);
  assert.equal(await page.locator('#import-button').evaluate(node=>node.disabled),true);
  await page.setViewportSize({width:390,height:820});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('mfe-top-bar .drawer').click();
  await page.locator('mfe-navigation-rail [data-destination="home"]').click();
  await page.locator('.home-dashboard').getByRole('heading',{name:'All drives',exact:true}).waitFor();
  assert.equal(await avatar.isVisible(),false);
  assert.equal(await add.isVisible(),false);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
