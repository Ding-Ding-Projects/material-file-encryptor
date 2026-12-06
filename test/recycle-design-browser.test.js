import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {startShellServer,launchBrowser,openShellPage} from './helpers/shell-fixture.js';

test('Recycle Bin renders real archive rows, its side panel summary, exact one-row restore, and locked redaction',async t=>{
 const executablePath=process.env.MFE_TEST_BROWSER_EXECUTABLE;
 const browser=executablePath?await (await import('playwright')).chromium.launch({executablePath}):await launchBrowser();
 if(!browser){t.skip('no Chromium-family browser could be launched');return;}
 const server=await startShellServer();t.after(async()=>{await browser.close();await server.close();});
 const {page,errors,close}=await openShellPage({browser,origin:server.origin,width:1440,height:900,colorScheme:'dark'});
 t.after(close);page.setDefaultTimeout(7000);
 await page.evaluate(()=>{
  const names=['Projects/Old logo.png','Draft notes.md','Scan 0412.pdf','Trips/Trip photos'];
  window.__archiveFixture=names.map((path,i)=>({id:'recycle-'+i,path,length:[225280,8192,2457600,0][i],isDirectory:i===3,isAvailable:true,deleted:true,timestampUtc:'2026-11-'+(21+i)+'T10:00:00Z'}));
  window.__archiveMutationCalls=[];
  window.drive.recycled=async()=>window.__archiveFixture;
  window.drive.restoreDeleted=async ids=>{window.__archiveMutationCalls.push([...ids]);window.__archiveFixture=window.__archiveFixture.filter(row=>!ids.includes(row.id));return window.testState;};
  window.drive.emptyRecycleBin=async()=>{throw Error('Capture must not empty the Recycle Bin');};
  const shell=document.querySelector('mfe-workspace-shell');shell.activate('recycle');
 });
 const root=page.locator('#view-recycle');
 // The board's summary banner carries the facts; its first fact is the item count, the second the space held.
 const fact=n=>root.locator('#recycle-side dl dd').nth(n);
 await root.locator('#recycle-list .archive-row').first().waitFor({state:'visible'});assert.equal(await root.locator('#recycle-list .archive-row').count(),4);
 assert.equal(await fact(0).textContent(),'4');
 assert.match(await fact(1).textContent(),/MB/);
 const boxA=await root.locator('mfe-data-table').boundingBox(),boxB=await root.locator('#recycle-side').boundingBox();
 // The board draws the summary as a banner above the list.
 assert.ok(boxB.y+boxB.height<=boxA.y);
 assert.equal(await root.locator('#empty-recycle').evaluate(e=>!e.disabled),true);
 const out=process.env.MFE_RECYCLE_CAPTURE;
 if(out){await page.evaluate(()=>document.activeElement?.blur());await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,'recycle-desktop.png'),animations:'disabled'});}
 await page.setViewportSize({width:390,height:820});
 await page.waitForFunction(()=>matchMedia('(max-width:450px)').matches);
 const narrowA=await root.locator('mfe-data-table').boundingBox(),narrowB=await root.locator('#recycle-side').boundingBox();
 const apart=(a,b)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)<=1||Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)<=1;
 assert.ok(apart(narrowA,narrowB),'the list and the side panel do not cover each other');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 if(out)await page.screenshot({path:path.join(out,'recycle-narrow.png'),animations:'disabled'});
 await page.setViewportSize({width:1440,height:900});
 await root.getByRole('button',{name:'Restore Old logo.png',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#recycle-side dl dd')?.textContent==='3');
 assert.deepEqual(await page.evaluate(()=>window.__archiveMutationCalls),[['recycle-0']]);
 await page.evaluate(()=>window.pushState({locked:true,mounted:false,files:[]}));
 await root.locator('#recycle-list .archive-row').first().waitFor({state:'detached'});
 assert.equal(await fact(0).textContent(),'0');
 assert.equal(await root.locator('#empty-recycle').evaluate(e=>!e.disabled),false);
 assert.deepEqual(errors,[]);
});
