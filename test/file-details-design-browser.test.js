import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {startShellServer,launchBrowser,openShellPage} from './helpers/shell-fixture.js';

test('File details shares the authentic current files and clears names on vault lock',async t=>{
 const executablePath=process.env.MFE_TEST_BROWSER_EXECUTABLE;
 const browser=executablePath?await (await import('playwright')).chromium.launch({executablePath}):await launchBrowser();
 if(!browser){t.skip('no Chromium-family browser could be launched');return;}
 const server=await startShellServer();t.after(async()=>{await browser.close();await server.close();});
 const {page,errors,close}=await openShellPage({browser,origin:server.origin,width:1440,height:900,colorScheme:'dark'});
 t.after(close);page.setDefaultTimeout(9000);
 await page.evaluate(()=>{
  window.__detailReads=[];
  window.drive.listVersions=async id=>{window.__detailReads.push(id);return [{id:id+'-v1',entryId:id,path:'Version on this drive',timestampUtc:'2026-11-21T10:00:00Z',length:4400000,isAvailable:true}];};
  const shell=document.querySelector('mfe-workspace-shell');shell.model.openTab({id:'details',label:'File details'});shell.activate('details');
 });
 const root=page.locator('#view-details'),files=root.locator('.details-file-card'),detail=root.locator('.file-details');
 const picked=files.getByRole('button',{name:/Quarterly report Q3\.pdf/});
 await picked.waitFor({state:'visible'});
 assert.equal(await files.locator('tbody tr').count(),9);
 await picked.click();
 await detail.getByRole('heading',{name:'Quarterly report Q3.pdf',exact:true}).waitFor();
 // The All versions board names each version and keeps its path in the row tooltip.
 await detail.locator('.file-details-row').filter({hasText:'Version 1'}).waitFor({state:'visible'});
 assert.match(await detail.locator('.file-details-sub').first().getAttribute('title'),/Version on this drive/);
 assert.deepEqual(await page.evaluate(()=>[...new Set(window.__detailReads)]),['f1']);
 const [a,b]=await Promise.all([files.boundingBox(),detail.boundingBox()]);assert.ok(a.x+a.width<=b.x);
 const out=process.env.MFE_DETAILS_CAPTURE;
 if(out){await fs.mkdir(out,{recursive:true});await page.evaluate(()=>document.activeElement?.blur());await page.screenshot({path:path.join(out,'file-details-desktop.png'),animations:'disabled'});}
 await page.setViewportSize({width:390,height:820});
 await page.waitForFunction(()=>matchMedia('(max-width:500px)').matches);
 const [sa,sb]=await Promise.all([files.boundingBox(),detail.boundingBox()]);assert.ok(sa.y+sa.height<=sb.y+1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.evaluate(()=>window.pushState({locked:true,mounted:false,files:[]}));
 await picked.waitFor({state:'detached'});
 await detail.getByRole('heading',{name:'Select a file',exact:true}).waitFor();
 assert.equal(await files.locator('tbody tr').count(),0);
 assert.deepEqual(errors,[]);
});
