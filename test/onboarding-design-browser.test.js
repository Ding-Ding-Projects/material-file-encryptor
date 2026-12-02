import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {startShellServer,launchBrowser,openShellPage} from './helpers/shell-fixture.js';

test('setup guide has a step rail beside the live step card and navigates on narrow screens',async t=>{
 const executablePath=process.env.MFE_TEST_BROWSER_EXECUTABLE;
 const browser=executablePath?await (await import('playwright')).chromium.launch({executablePath}):await launchBrowser();
 if(!browser){t.skip('no Chromium-family browser could be launched');return;}
 const server=await startShellServer();t.after(async()=>{await browser.close();await server.close();});
 const {page,errors,close}=await openShellPage({browser,origin:server.origin,width:1440,height:900,colorScheme:'dark'});
 t.after(close);page.setDefaultTimeout(9000);
 await page.evaluate(()=>document.querySelector('mfe-workspace-shell').activate('help'));
 await page.locator('#open-setup-guide').click();
 const guide=page.locator('#view-onboarding');
 const heading=guide.locator('#onboarding-title');
 await heading.getByText('Welcome',{exact:true}).waitFor({state:'visible'});
 const rail=guide.locator('.onboarding-steps'),panel=guide.locator('.onboarding-panel');
 const [largeA,largeB]=await Promise.all([rail.boundingBox(),panel.boundingBox()]);
 assert.ok(largeA.x+largeA.width<=largeB.x);
 // The step chip is a Material button, which hands aria-current to its inner button.
 assert.equal(await rail.locator('.onboarding-step-chip[data-state=current]').evaluate(el=>el.getAttribute('aria-current')??el.ariaCurrent),'step');
 const out=process.env.MFE_ONBOARDING_CAPTURE;
 if(out){await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,'setup-guide-desktop.png'),animations:'disabled'});}
 await guide.locator('[data-focus-key=next]').click();
 await heading.getByText('Look and language',{exact:true}).waitFor({state:'visible'});
 await page.setViewportSize({width:390,height:820});
 await page.waitForFunction(()=>matchMedia('(max-width:699px)').matches);
 const [smallA,smallB]=await Promise.all([rail.boundingBox(),panel.boundingBox()]);
 assert.ok(smallA.y+smallA.height<=smallB.y+1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await guide.locator('[data-focus-key=back]').click();
 await heading.getByText('Welcome',{exact:true}).waitFor({state:'visible'});
 assert.deepEqual(errors,[]);
});
