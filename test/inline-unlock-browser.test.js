// Production renderer with an in-memory host bridge. No vault, Electron or registry calls.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {chromium} from 'playwright';
import {launchBrowser, shellState, startShellServer} from './helpers/shell-fixture.js';
import {rendererFeatureFixtureScript} from './helpers/renderer-feature-fixture.js';

test('inline unlock plays refusal and success only after the host confirms those outcomes', async t => {
  const executablePath=process.env.CHROMIUM_PATH;
  const browser=executablePath ? await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-background-networking']}) : await launchBrowser();
  if (!browser) return t.skip('No Chromium-family browser installed');
  t.after(()=>browser.close());
  const server=await startShellServer();
  t.after(()=>server.close());
  const context=await browser.newContext({viewport:{width:1440,height:900},colorScheme:'dark',serviceWorkers:'block',reducedMotion:'no-preference'});
  t.after(()=>context.close());
  const unwanted=[];
  await context.route('**/*', async route=>{
    const req=route.request();
    if(new URL(req.url()).origin!==new URL(server.origin).origin||!['GET','HEAD'].includes(req.method())){
      unwanted.push(req.method()); return route.abort();
    }
    return route.continue();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  const name='Sample locked drive';
  const state=shellState({driveName:name,locked:true,mounted:false,files:[],sessions:[{sessionId:'main',driveName:name,driveLetter:'M:',locked:true,mounted:false}]});
  const bridge=rendererFeatureFixtureScript(({bridge})=>{
    const state=window.fixtureState;
    window.fixtureCalls=0;
    window.drive={...bridge,status:async()=>structuredClone(state),onStatus:()=>()=>{},operations:async()=>[],
      listFiles:async()=>({items:[],nextCursor:null}),history:async()=>[],recycled:async()=>[],
      unlock:async options=>{
        window.fixtureCalls++;
        if(options.storageDir!==state.storageDir||options.cacheDir!==state.cacheDir||options.driveLetter!==state.driveLetter)throw Error('Unexpected synthetic configuration.');
        const accepted=options.password==='fixture-right';
        await new Promise(resolve=>{window.finishUnlockRequest=resolve;});
        if(!accepted)throw Error('The password or key file is not correct.');
        Object.assign(state,{locked:false,mounted:true});
        Object.assign(state.sessions[0],{locked:false,mounted:true});
        return structuredClone(state);
      }};
  });
  await page.addInitScript(`window.fixtureState=${JSON.stringify(state)};window.__recordRendererFixture=async()=>{};localStorage.setItem('mfe.startup.completed.v1','1');localStorage.setItem('mfe.onboarding.v1',JSON.stringify({version:1,status:'skipped',step:'welcome',done:[],skipped:[],choices:{},updatedAt:1}));${bridge}`);
  await page.goto(server.origin);
  await page.locator('#drive-tabs [role=tab]').first().waitFor({state:'attached'});
  const skip=page.getByRole('button',{name:'Skip setup',exact:true});
  if(await skip.isVisible()){await skip.click();await skip.waitFor({state:'hidden'});}
  await page.locator('mfe-navigation-rail [data-destination=drive]').click();
  const input=page.locator('#unlock-password input');
  const submit=page.locator('#unlock-submit');
  const inlineError=page.locator('#unlock-error');
  const overlay=page.locator('[data-moment]');
  const captures=process.env.MFE_UNLOCK_CAPTURE_DIR;
  if(captures)await fs.mkdir(captures,{recursive:true});
  const capture=async kind=>{
    const stage=page.locator(`[data-moment="${kind}"]`);
    await stage.waitFor();
    assert.equal(await stage.getAttribute('aria-hidden'),'true');
    if(captures){
      await stage.evaluate(el=>{for(const a of el.getAnimations({subtree:true})){const timing=a.effect.getTiming();a.pause();a.currentTime=Number(timing.delay)+Number(timing.duration)*0.52;}});
      const raw=await page.screenshot({animations:'allow'});
      await fs.writeFile(path.join(captures,kind+'.png'),raw,{flag:'wx'});
    }
    await page.keyboard.press('Escape');
    await stage.waitFor({state:'detached'});
  };
  const complete=async calls=>{
    await page.waitForFunction(expected=>window.fixtureCalls===expected&&typeof window.finishUnlockRequest==='function',calls);
    assert.equal(await overlay.count(),0,'no moment while the host outcome is pending');
    await page.evaluate(()=>{const finish=window.finishUnlockRequest;delete window.finishUnlockRequest;finish();});
  };

  await submit.click();
  await inlineError.waitFor();
  assert.match(await inlineError.textContent(),/Enter your password/i);
  assert.equal(await page.evaluate(()=>window.fixtureCalls),0);
  assert.equal(await overlay.count(),0);

  await input.fill('fixture-wrong');
  await submit.click();
  await complete(1);
  await inlineError.waitFor();
  assert.match(await inlineError.textContent(),/not correct/i);
  assert.equal(await page.locator('#locked-state').isVisible(),true);
  await capture('unlock-refused');

  // Reduced motion keeps the same inline result, but never plays a stage.
  await page.emulateMedia({reducedMotion:'reduce'});
  await input.fill('fixture-wrong');
  await submit.click();
  await complete(2);
  await inlineError.waitFor();
  assert.match(await inlineError.textContent(),/not correct/i);
  assert.equal(await overlay.count(),0);
  await page.emulateMedia({reducedMotion:'no-preference'});

  await input.fill('fixture-right');
  await submit.click();
  await complete(3);
  await capture('unlock');
  // The card says the drive is open until Open drive shows its files.
  await page.locator('#drive-open-files').click();
  await page.locator('#locked-state').waitFor({state:'hidden'});
  assert.equal(await page.locator('#unlock-password').evaluate(node=>node.value),'');
  assert.deepEqual(errors,[]);
  assert.deepEqual(unwanted,[]);
});
