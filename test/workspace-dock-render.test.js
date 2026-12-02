// Uses only the renderer and its synthetic bridge, never any real vault. Exercises the docked workspace (dockview).
// Pages are not moved into dockview panels; each page is anchored over its panel, so placement is checked by geometry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {startShellServer,launchBrowser,openShellPage} from './helpers/shell-fixture.js';

const GROUPS='mfe-main-workspace .dock-root .dv-groupview';
const visibleGroups=page=>page.evaluate(selector=>[...document.querySelectorAll(selector)].filter(group=>{const box=group.getBoundingClientRect();return box.width>0&&box.height>0;}).length,GROUPS);
const box=(page,id)=>page.locator('#'+id).boundingBox();
async function open(t,width=1600){
 const executablePath=process.env.MFE_TEST_BROWSER_EXECUTABLE;
 const browser=executablePath?await (await import('playwright')).chromium.launch({executablePath}):await launchBrowser();
 if(!browser){t.skip('no Chromium-family browser could be launched');return null;}
 const server=await startShellServer();
 t.after(async()=>{await browser.close();await server.close();});
 const {page,errors,close}=await openShellPage({browser,origin:server.origin,width,height:900});
 t.after(close);
 page.setDefaultTimeout(8000);
 await page.locator('mfe-main-workspace .dock-root').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('mfe-workspace-shell')?.hasAttribute('data-docked'));
 return {page,errors};
}
// Waits until no group moves or resizes between two looks, so a measurement is not taken mid-animation.
async function settle(page){
 let last='';
 for(let i=0;i<40;i++){
  const now=await page.evaluate(selector=>JSON.stringify([...document.querySelectorAll(selector)].map(group=>{const b=group.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)];})),GROUPS);
  if(now===last)return;last=now;await page.waitForTimeout(150);
 }
}
// Opens a page through the workspace, then splits it from the keyboard.
async function splitOff(page,id,keys){
 const before=await visibleGroups(page);
 await page.evaluate(view=>document.querySelector('mfe-workspace-shell').activate(view),id);
 await page.locator('#view-'+id).waitFor({state:'visible'});
 await page.keyboard.press(keys);
 await page.waitForFunction(([selector,count])=>[...document.querySelectorAll(selector)].filter(group=>{const b=group.getBoundingClientRect();return b.width>0&&b.height>0;}).length>count,[GROUPS,before]);
 await settle(page);
}

test('real pages split, resize and float, keep the wide layout through a narrow window, and clear on lock',async t=>{
 const opened=await open(t);if(!opened)return;
 const {page,errors}=opened;
 await splitOff(page,'help','Alt+Shift+N');
 const drive=await box(page,'view-drive'),help=await box(page,'view-help');
 assert.ok(drive&&help&&drive.x+drive.width<=help.x+5,'Help stands to the right of the drive');
 const width=help.width;
 await page.keyboard.press('Alt+Shift+BracketRight');
 await page.waitForFunction(old=>document.getElementById('view-help').getBoundingClientRect().width>old+1,width);
 await settle(page);
 await page.keyboard.press('Alt+Shift+F');
 await page.waitForFunction(()=>(()=>{const v=document.getElementById('view-help')?.getBoundingClientRect();return Boolean(v&&v.width>0&&[...document.querySelectorAll('.dv-resize-container')].some(c=>{const r=c.getBoundingClientRect();return v.left>=r.left-3&&v.right<=r.right+3&&v.top>=r.top-3&&v.bottom<=r.bottom+3;}));})());
 await settle(page);
 const x0=(await box(page,'view-help')).x;
 await page.keyboard.press('Alt+Control+Shift+ArrowLeft');
 await page.waitForFunction(prev=>document.getElementById('view-help').getBoundingClientRect().left<prev-3,x0);
 await page.keyboard.press('Alt+Shift+F');
 await page.waitForFunction(()=>!(()=>{const v=document.getElementById('view-help')?.getBoundingClientRect();return Boolean(v&&v.width>0&&[...document.querySelectorAll('.dv-resize-container')].some(c=>{const r=c.getBoundingClientRect();return v.left>=r.left-3&&v.right<=r.right+3&&v.top>=r.top-3&&v.bottom<=r.bottom+3;}));})());
 await page.setViewportSize({width:560,height:880});
 await page.waitForFunction(()=>document.querySelector('mfe-main-workspace .dock-root')?.hasAttribute('data-compact'));
 assert.equal(await visibleGroups(page),1,'a narrow window shows one group of tabs');
 await page.setViewportSize({width:1600,height:900});
 await page.waitForFunction(()=>!document.querySelector('mfe-main-workspace .dock-root')?.hasAttribute('data-compact'));
 await page.waitForFunction(selector=>[...document.querySelectorAll(selector)].filter(group=>{const b=group.getBoundingClientRect();return b.width>0&&b.height>0;}).length>1,GROUPS);
 // A page shown beside the active one loads its own content, and reloads when the drive changes.
 await page.evaluate(()=>{const history=window.drive.history;window.dockHistoryRequests=0;window.drive.history=()=>{window.dockHistoryRequests++;return history();};});
 await splitOff(page,'history','Alt+Shift+J');
 await page.waitForFunction(()=>window.dockHistoryRequests>=1);
 const calls=await page.evaluate(()=>window.dockHistoryRequests);
 await page.evaluate(()=>window.pushState({sessionId:'s2',driveName:'Second synthetic vault'}));
 await page.waitForFunction(initial=>window.dockHistoryRequests>initial,calls);
 // A locked drive leaves nothing readable in any pane.
 await page.evaluate(()=>window.pushState({locked:true,mounted:false,files:[]}));
 await page.waitForFunction(()=>/Unlock a drive/.test(document.getElementById('history-message')?.textContent||''));
 assert.equal(await page.locator('#history-list tr').count(),0);
 assert.deepEqual(errors,[]);
});

test('three groups tile without overlap and keep their arrangement through maximise and a narrow window',async t=>{
 const opened=await open(t);if(!opened)return;
 const {page,errors}=opened;
 await splitOff(page,'help','Alt+Shift+N');
 await splitOff(page,'settings','Alt+Shift+J');
 const ids=['view-drive','view-help','view-settings'];
 const boxes=await Promise.all(ids.map(id=>box(page,id)));
 assert.ok(boxes.every(Boolean),JSON.stringify(boxes));
 const overlap=(a,b)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>2&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>2;
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)assert.equal(overlap(boxes[i],boxes[j]),false,JSON.stringify(boxes));
 const count=await visibleGroups(page);
 assert.ok(count>=3,String(count));
 await page.keyboard.press('Alt+Shift+M');
 await page.waitForFunction(selector=>[...document.querySelectorAll(selector)].filter(group=>{const b=group.getBoundingClientRect();return b.width>0&&b.height>0;}).length===1,GROUPS);
 await page.keyboard.press('Alt+Shift+M');
 await page.waitForFunction(([selector,n])=>[...document.querySelectorAll(selector)].filter(group=>{const b=group.getBoundingClientRect();return b.width>0&&b.height>0;}).length===n,[GROUPS,count]);
 await page.setViewportSize({width:560,height:900});
 await page.waitForFunction(()=>document.querySelector('mfe-main-workspace .dock-root')?.hasAttribute('data-compact'));
 await page.setViewportSize({width:1600,height:900});
 await page.waitForFunction(([selector,n])=>[...document.querySelectorAll(selector)].filter(group=>{const b=group.getBoundingClientRect();return b.width>0&&b.height>0;}).length===n,[GROUPS,count]);
 assert.deepEqual(errors,[]);
});

test('pick up and place a tab from the keyboard, and Escape puts it back without changing the layout',async t=>{
 const opened=await open(t);if(!opened)return;
 const {page,errors}=opened;
 await page.evaluate(()=>document.querySelector('mfe-workspace-shell').activate('help'));
 await page.locator('#view-help').waitFor({state:'visible'});
 const before=await visibleGroups(page);
 await page.keyboard.press('Alt+Shift+K');
 await page.waitForFunction(()=>document.querySelector('mfe-main-workspace')?.dataset.dockPick==='true');
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>!document.querySelector('mfe-main-workspace')?.dataset.dockPick);
 assert.equal(await visibleGroups(page),before,'Escape leaves the layout as it was');
 await page.keyboard.press('Alt+Shift+K');
 await page.waitForFunction(()=>document.querySelector('mfe-main-workspace')?.dataset.dockPick==='true');
 await page.keyboard.press('ArrowLeft');
 await page.keyboard.press('Enter');
 await page.waitForFunction(([selector,n])=>[...document.querySelectorAll(selector)].filter(group=>{const b=group.getBoundingClientRect();return b.width>0&&b.height>0;}).length>n,[GROUPS,before]);
 const help=await box(page,'view-help'),drive=await box(page,'view-drive');
 assert.ok(help&&drive&&help.x+help.width<=drive.x+5,'Help now stands to the left of the drive');
 assert.deepEqual(errors,[]);
});
