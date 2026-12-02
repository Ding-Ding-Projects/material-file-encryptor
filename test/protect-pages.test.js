// Shared files and File hosting as docked pages, as their boards draw them, with the dialog route kept for sharing,
// receiving, setting up and making a link. The rendered check runs the source renderer with the stubbed bridge in a
// Chromium-family browser; it is not installed-application evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('the list routes open the docked pages and the other routes keep the dialog', () => {
  const app = read('src/renderer/app.js');
  assert.match(app, /mountFeature\('shared','Shared files'[\s\S]{0,200}mountSharePage\(/);
  assert.match(app, /mountFeature\('file-hosting','File hosting'[\s\S]{0,200}mountFileHostingPage\(/);
  assert.match(app, /if \(mode === 'list' && featureMounts\.get\('shared'\) && foundation\)/);
  assert.match(app, /if \(mode === 'manage' && featureMounts\.get\('file-hosting'\) && foundation\)/);
  assert.match(app, /shareView = module\.mountShareDialog\(document\.body/, 'sharing a file still uses the dialog');
  assert.match(app, /hostingView = module\.mountFileHostingDialog\(document\.body/, 'setting up hosting still uses the dialog');
  assert.match(read('src/renderer/performance-timing.js'), /'shared','file-hosting'\]/, 'the pages report their mount timing');
  for (const file of ['src/renderer/features/share/dialog.js', 'src/renderer/features/file-hosting/dialog.js']) assert.match(read(file), /this\.pageHost\.open = true/, file);
});

const {startShellServer, launchBrowser, openShellPage} = await import('./helpers/shell-fixture.js');
const browser = await launchBrowser();
const skip = browser ? false : 'no Chromium-family browser could be launched';
const hosting = skip ? null : await startShellServer();
const init = 'window.drive.shareList=async()=>({entries:[]});window.drive.hostingInstances=async()=>({instances:[]});';

test('Shared files and File hosting open as docked pages with their tabs and no modal frame', {skip}, async () => {
  const {page, errors, close} = await openShellPage({browser, origin: hosting.origin, width: 1280, height: 900, init});
  await page.evaluate(() => window.dispatchEvent(new Event('mfe:open-shared-files')));
  await page.waitForTimeout(800);
  const shared = await page.evaluate(() => {
    const view = document.getElementById('view-shared'), host = view?.querySelector('mfe-share-dialog');
    return {shown: Boolean(view && !view.hidden), page: host?.hasAttribute('data-page'), tabs: host?.shadowRoot.querySelectorAll('.page-host [role=tab], .page-host .tab').length > 0, title: document.querySelector('.page-intro-title').textContent};
  });
  assert.deepEqual(shared, {shown: true, page: true, tabs: true, title: 'Shared files'});
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('mfe:open-file-hosting', {detail: {mode: 'manage'}})));
  await page.waitForTimeout(800);
  const files = await page.evaluate(() => ({shown: !document.getElementById('view-file-hosting').hidden, title: document.querySelector('.page-intro-title').textContent, modal: [...document.querySelectorAll('body > mfe-file-hosting-dialog')].length}));
  assert.deepEqual(files, {shown: true, title: 'File hosting', modal: 0});
  assert.deepEqual(errors, []);
  await close();
});

test.after(async () => { await hosting?.close(); await browser?.close(); });
