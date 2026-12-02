// GitHub-hosted Windows evidence only. Uses an owned empty profile and the
// packaged renderer without replacing the bridge or creating an encrypted drive.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {_electron as electron} from 'playwright';

if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')
 throw new Error('Packaged workspace capture requires an isolated GitHub-hosted Windows runner.');
const commit=process.env.GITHUB_SHA;
assert.match(commit??'',/^[0-9a-f]{40}$/);
const exe=path.resolve('out/material-file-encryptor-win32-x64/MaterialFileEncryptor.exe');
const out=path.resolve('out/evidence/workspace-panes');
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'mfe-workspace-proof-'));
const captures=[],errors=[];
let app,verifiedQuit=false;
await fs.access(exe);
await fs.mkdir(out,{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
try{
 app=await electron.launch({executablePath:exe,args:['--desktop-check','--verification-profile='+profile],timeout:60000});
 const page=await app.firstWindow({timeout:30000});
 page.setDefaultTimeout(24000);
 await page.waitForURL(url=>url.protocol==='file:'&&url.pathname.endsWith('/src/renderer/index.html'),{waitUntil:'domcontentloaded',timeout:45000});
 page.on('pageerror',error=>errors.push(error.name));
 const identity=await app.evaluate(({app,BrowserWindow})=>{
   const io=process.getBuiltinModule('fs'),paths=process.getBuiltinModule('path');
   const metadata=JSON.parse(io.readFileSync(paths.join(app.getAppPath(),'src','shared','build-metadata.json'),'utf8'));
   const p=BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
   return {packaged:app.isPackaged,asar:paths.basename(app.getAppPath()),source:metadata.sourceCommit,userData:app.getPath('userData'),sandbox:p.sandbox,isolation:p.contextIsolation,node:p.nodeIntegration};
 });
 assert.equal(identity.packaged,true);assert.equal(identity.asar,'app.asar');assert.equal(identity.source,commit);
 assert.equal(path.resolve(identity.userData).toLowerCase(),path.resolve(profile).toLowerCase());
 assert.deepEqual([identity.sandbox,identity.isolation,identity.node],[true,true,false]);
 // Wait for the UI in its original document. Reloading app.asar's file URL
 // can abort the initial load and is not necessary to dismiss the setup guide.
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1410,820));
 // The docked workspace (dockview) replaces the plain tab strip once it has started.
 await page.locator('mfe-main-workspace .dock-root').waitFor({state:'visible'});
 await page.waitForFunction(()=>{
  const sidebar=document.querySelector('mfe-navigation-rail');
  return window.drive&&typeof window.drive.status==='function'&&sidebar?.nodes&&document.querySelector('mfe-workspace-shell[data-docked]');
 },null,{timeout:30000});
 // The first navigation row can be a tree disclosure on an empty profile.
 // Call the production workspace navigation entry point, which does not change
 // files or the preload bridge, and handle the initial asynchronous guide.
 async function openDriveView(){
  for(let i=0;i<16;i++){
   const state=await page.evaluate(()=>{
    const onboarding=document.querySelector('#view-onboarding');
    if(onboarding&&!onboarding.hidden){
     const skip=[...onboarding.querySelectorAll('md-text-button')].find(button=>/Skip setup/.test(button.textContent));
     if(skip&&!skip.disabled)skip.click();
     return 'guide';
    }
    if(!document.getElementById('view-drive')?.hidden)return 'drive';
    document.querySelector('mfe-workspace-shell')?.activate?.('drive');
    return 'opening';
   });
   if(state==='drive'){
    await page.waitForTimeout(220);
    if(await page.locator('#view-drive').isVisible()&&!await page.locator('#view-onboarding').isVisible())return;
   }
   await page.waitForTimeout(350);
  }
  const {active,guide}=await page.evaluate(()=>({active:document.querySelector('#page-intro')?.dataset.page,guide:!document.getElementById('view-onboarding')?.hidden}));
  throw new Error('The public workspace did not settle on the drive view (destination '+String(active||'unknown')+', onboarding '+guide+').');
 }
 await openDriveView();
 assert.equal(await page.evaluate(async()=>Boolean((await window.drive.status()).locked)),true);
 assert.equal(await page.locator('#file-list tr').count(),0);
 const help=page.locator('#view-help');
 const capture=async(name,action)=>{
  const file=name+'.png';
  const bytes=await page.screenshot({path:path.join(out,file),fullPage:false,animations:'disabled'});
  captures.push({file,sha256:sha(bytes),action,viewport:await page.evaluate(()=>({width:innerWidth,height:innerHeight}))});
 };
 const groups=()=>page.evaluate(()=>[...document.querySelectorAll('mfe-main-workspace .dock-root .dv-groupview')].filter(group=>group.getBoundingClientRect().width>0).length);
 const helpBox=()=>help.boundingBox();
 const before=await groups();
 // Open Help through the workspace entry point, then split it to the right with the keyboard command.
 await page.evaluate(()=>document.querySelector('mfe-workspace-shell').activate('help'));
 await help.waitFor({state:'visible'});
 await page.keyboard.press('Alt+Shift+N');
 await page.waitForFunction(count=>[...document.querySelectorAll('mfe-main-workspace .dock-root .dv-groupview')].filter(group=>group.getBoundingClientRect().width>0).length>count,before);
 const [primary,secondary]=await Promise.all([page.locator('#view-drive').boundingBox(),helpBox()]);
 assert.ok(primary&&secondary&&primary.x+primary.width<=secondary.x+4,'Help sits to the right of the drive');
 await capture('workspace-split-packaged','Split right (Alt+Shift+N); the real Help page beside the locked drive');
 const wideBefore=(await helpBox()).width;
 await page.keyboard.press('Alt+Shift+BracketRight');
 await page.waitForFunction(width=>document.getElementById('view-help').getBoundingClientRect().width>width+1,wideBefore);
 await capture('workspace-resized-packaged','Keyboard resize (Alt+Shift+]) widens the Help group');
 await page.keyboard.press('Alt+Shift+F');
 await page.waitForFunction(()=>(()=>{const v=document.getElementById('view-help')?.getBoundingClientRect();return Boolean(v&&v.width>0&&[...document.querySelectorAll('.dv-resize-container')].some(c=>{const r=c.getBoundingClientRect();return v.left>=r.left-3&&v.right<=r.right+3&&v.top>=r.top-3&&v.bottom<=r.bottom+3;}));})());
 await capture('workspace-floating-packaged','Float the Help group (Alt+Shift+F) over the locked workspace');
 await page.keyboard.press('Alt+Shift+Y');
 await page.waitForFunction(()=>document.querySelector('md-dialog.dock-layouts')?.open===true);
 await capture('workspace-layouts-packaged','The Layouts dialog (Alt+Shift+Y) with the current arrangement drawn');
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>document.querySelector('md-dialog.dock-layouts')?.open!==true);
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(560,720));
 await page.waitForFunction(()=>document.querySelector('mfe-main-workspace .dock-root')?.hasAttribute('data-compact'));
 await capture('workspace-narrow-packaged','A narrow window shows one group of tabs and keeps the wide arrangement');
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1410,820));
 await page.waitForFunction(()=>!document.querySelector('mfe-main-workspace .dock-root')?.hasAttribute('data-compact'));
 await page.waitForFunction(()=>(()=>{const v=document.getElementById('view-help')?.getBoundingClientRect();return Boolean(v&&v.width>0&&[...document.querySelectorAll('.dv-resize-container')].some(c=>{const r=c.getBoundingClientRect();return v.left>=r.left-3&&v.right<=r.right+3&&v.top>=r.top-3&&v.bottom<=r.bottom+3;}));})());
 assert.deepEqual(errors,[]);
 const closure=await page.evaluate(()=>window.drive.verificationQuit());
 assert.equal(closure?.restored,true);verifiedQuit=true;
 await fs.writeFile(path.join(out,'receipt.json'),JSON.stringify({sourceCommit:commit,packaged:true,asar:true,ownedEmptyProfile:true,verifiedQuit,captures,coverage:'Docked workspace diagnostic subset (split, keyboard resize, float, layouts, narrow and wide). Not full design, physical DPI, or a populated native vault acceptance.'},null,2));
}finally{
 if(app)await app.close().catch(()=>{});
 if(verifiedQuit)await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});
}
