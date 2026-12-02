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
 await page.locator('.workspace-dock-controls').waitFor({state:'visible'});
 await page.waitForFunction(()=>{
  const sidebar=document.querySelector('mfe-navigation-rail');
  const dock=document.querySelector('.workspace-dock-controls');
  return window.drive&&typeof window.drive.status==='function'&&sidebar?.nodes&&dock?.querySelector('select');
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
 const host=page.locator('mfe-main-workspace');
 const help=page.locator('#view-help');
 const capture=async(name,action)=>{
  const file=name+'.png';
  const bytes=await page.screenshot({path:path.join(out,file),fullPage:false,animations:'disabled'});
  captures.push({file,sha256:sha(bytes),action,viewport:await page.evaluate(()=>({width:innerWidth,height:innerHeight}))});
 };
 await page.locator('.workspace-dock-controls select').selectOption('help');
 await page.locator('.workspace-dock-controls [data-mode="single"]').focus();
 await page.keyboard.press('Alt+Shift+k');
 const guide=page.locator('.workspace-placement-dialog');
 await guide.waitFor({state:'visible'});
 await capture('workspace-keyboard-placement-packaged','Open the placement chooser through its workspace keyboard shortcut.');
 await page.keyboard.press('Escape');
 await guide.waitFor({state:'hidden'});
 await page.locator('[data-mode="right"]').click();
 await help.waitFor({state:'visible'});
 await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('mfe-main-workspace')).getPropertyValue('--workspace-dock-reserve-x'))>0);
 const [primary,secondary]=await Promise.all([page.locator('#view-drive').boundingBox(),help.boundingBox()]);
 assert.ok(primary&&secondary&&primary.x+primary.width<=secondary.x+4);
 await capture('workspace-split-packaged','Split right; existing help content rendered beside the locked workspace');
 const sash=page.locator('.workspace-dock-sash');
 const old=Number(await sash.getAttribute('aria-valuenow'));await sash.press('ArrowRight');
 assert.ok(Number(await sash.getAttribute('aria-valuenow'))>old);
 await capture('workspace-resized-packaged','Keyboard resize changes the separator value');
 await page.locator('[data-mode="float"]').click();
 await page.locator('.workspace-dock-grip').waitFor({state:'visible'});
 assert.equal(await host.getAttribute('data-workspace-dock'),'float');
 await capture('workspace-floating-packaged','Float the real help view over the locked workspace');
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(700,720));
 await help.waitFor({state:'hidden'});
 assert.equal(await host.getAttribute('data-workspace-dock'),null);
 await capture('workspace-narrow-packaged','Narrow window suppresses the floating pane without erasing layout');
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1410,820));
 await help.waitFor({state:'visible'});
 assert.equal(await host.getAttribute('data-workspace-dock'),'float');
 assert.deepEqual(errors,[]);
 const closure=await page.evaluate(()=>window.drive.verificationQuit());
 assert.equal(closure?.restored,true);verifiedQuit=true;
 await fs.writeFile(path.join(out,'receipt.json'),JSON.stringify({sourceCommit:commit,packaged:true,asar:true,ownedEmptyProfile:true,verifiedQuit,captures,coverage:'Workspace pane diagnostic subset. Not full design, physical DPI, or a populated native vault acceptance.'},null,2));
}finally{
 if(app)await app.close().catch(()=>{});
 if(verifiedQuit)await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});
}
