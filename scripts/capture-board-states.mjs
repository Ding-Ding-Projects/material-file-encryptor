// Captures the desktop renderer in the same states the design boards show, for compare-board-parity.mjs.
//
// Usage: node scripts/capture-board-states.mjs [--out design/material-polish-2026-12/parity/app] [--only Main,Unlock] [--light]
//
// The renderer is served from source with the stubbed bridge from test/helpers/shell-fixture.js, so this proves layout and
// look, not installed-application behavior. Each row in BOARD_STATES names one board frame (board, stage) and sets up the
// renderer to show the same data: the drives, files, selection and operations the board shows. The clock and time zone are
// fixed so dates read exactly as on the board. A board frame without a row is reported as missing.
import fs from 'node:fs/promises';
import path from 'node:path';
import {startShellServer, launchBrowser, openShellPage, shellState} from '../test/helpers/shell-fixture.js';

const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
const out = path.resolve(option('--out', 'design/material-polish-2026-12/parity/app'));
const only = option('--only', '')?.split(',').filter(Boolean);
const themes = args.includes('--light') ? ['dark', 'light'] : ['dark'];

const NOW = '2026-12-04T09:20:00Z';
const MiB = 1048576;
const file = (id, filePath, size, offline, partCount, modified) => ({id, path: filePath, size, offline, partCount, partSizeBytes: 80 * MiB, modified});

/** The files every drive board shows, in board order. */
export const BOARD_FILES = [
  file('f1', 'Holiday 2026.mp4', 812e6, true, 11, '2026-12-04T09:14:00Z'),
  file('f2', 'Tax return.pdf', 2.4e6, true, 1, '2026-11-28T10:00:00Z'),
  file('f3', 'Recipes/index.md', 146e6, false, 38, '2026-11-21T10:00:00Z'),
  file('f4', 'Wedding album.zip', 1.6e9, false, 23, '2026-12-04T09:10:00Z'),
  file('f5', 'Notes.md', 12e3, true, 1, '2026-12-04T08:51:00Z'),
  file('f6', 'Budget.xlsx', 88e3, false, 1, '2026-12-02T10:00:00Z'),
  file('f7', 'Passport scan.png', 3.1e6, true, 1, '2026-10-19T10:00:00Z')
];

const sessions = locked => [
  {sessionId: 'e', driveName: 'Personal vault', driveLetter: 'E:', locked, mounted: !locked},
  {sessionId: 'f', driveName: 'Work archive', driveLetter: 'F:', locked: false, mounted: false},
  {sessionId: 'g', driveName: 'Family photos', driveLetter: 'G:', locked: true, mounted: false}
];

const UPLOAD = {id: 'op-upload', kind: 'upload', state: 'running', label: 'Uploading', detail: 'Wedding album.zip', part: 7, partCount: 23, bytesPerSecond: 4.2 * MiB};

const unlockedState = () => shellState({sessionId: 'e', driveName: 'Personal vault', driveLetter: 'E:', locked: false, mounted: true,
  files: BOARD_FILES, sessions: sessions(false), operations: [UPLOAD], sync: {running: false, lastSync: '2026-12-04T09:18:00Z'}});
const lockedState = () => shellState({sessionId: 'e', driveName: 'Personal vault', driveLetter: 'E:', locked: true, mounted: false,
  files: [], sessions: sessions(true), operations: []});

const selectFirstFile = async page => {
  await page.locator('#view-drive [role="row"], #view-drive tbody tr').filter({hasText: 'Holiday 2026.mp4'}).first().click();
  await page.waitForTimeout(400);
};

// Packaged setup uses only the app's own controls. The test password comes from the disposable board fixture
// (scripts/prepare-board-fixture.mjs) named by --fixture and is typed into the real unlock form; it is never printed.
const fixtureRoot = option('--fixture');
const testPassword = async letter => JSON.parse(await fs.readFile(path.join(fixtureRoot, 'test-passwords.json'), 'utf8'))[letter];
const visible = async locator => (await locator.count()) > 0 && await locator.first().isVisible();
async function packagedPrelude(page, theme) {
  const skip = page.getByText('Skip setup', {exact: true});
  if (await visible(skip)) { await skip.first().click(); await page.waitForTimeout(800); }
  const later = page.locator('.tour-offer').getByText('Not now', {exact: true});
  if (await visible(later)) await later.first().click();
  await page.evaluate(value => {
    const control = document.getElementById('theme-setting');
    if (control && control.value !== value) { control.value = value; control.dispatchEvent(new Event('input', {bubbles: true})); control.dispatchEvent(new Event('change', {bubbles: true})); }
  }, theme);
  await page.locator('mfe-navigation-rail [data-destination="drive"]').first().click();
  await page.waitForTimeout(600);
}
async function unlockDrive(page, letter, {wait = true} = {}) {
  if (!(await page.evaluate(() => window.drive.status().then(state => state.locked)))) return;
  await page.locator('input[type="password"]:visible').first().fill(await testPassword(letter));
  await page.getByRole('button', {name: /Unlock and mount/}).first().click();
  if (wait) await page.waitForFunction(() => document.body.innerText.includes('Holiday 2026.mp4'), null, {timeout: 60000});
}
const packagedTheme = () => option('--theme', 'dark');

/** One row per board frame. `setup` runs after the fixture page opens; `packagedSetup` drives the built app. */
export const BOARD_STATES = [
  {board: 'Main', stage: null, state: unlockedState, setup: selectFirstFile,
    packagedSetup: async page => { await packagedPrelude(page, packagedTheme()); await unlockDrive(page, 'E:'); await selectFirstFile(page); }},
  {board: 'Unlock', stage: 'locked', state: lockedState, packagedSetup: page => packagedPrelude(page, packagedTheme())},
  {board: 'Unlock', stage: 'unlocking', state: lockedState, setup: async page => {
    await page.evaluate(() => { window.drive.unlock = () => new Promise(() => {}); });
    await page.locator('input[type="password"]').first().fill('correct horse battery staple');
    await page.getByRole('button', {name: /Unlock and mount/}).first().click();
    await page.waitForTimeout(600);
  }},
  {board: 'Unlock', stage: 'unlocked', state: unlockedState, setup: selectFirstFile}
];

const frameName = (row, theme) => `${row.board}${row.stage ? '--' + row.stage : ''}--${theme}.png`;

await fs.mkdir(out, {recursive: true});

// Packaged mode: attach to a built app that is already running with --remote-debugging-port on loopback and capture the
// rows named by --only for its current drive state, in the theme it is showing. The app, not a stub, supplies the data.
const cdpPort = option('--cdp');
if (cdpPort) {
  const {chromium} = await import('playwright');
  const theme = option('--theme', 'dark');
  const remote = await chromium.connectOverCDP(`http://127.0.0.1:${Number(cdpPort)}`);
  const results = [];
  try {
    const page = remote.contexts().flatMap(context => context.pages()).find(candidate => /src\/renderer\/index\.html$/.test(new URL(candidate.url()).pathname));
    if (!page) throw new Error('The running app has no renderer page on that port.');
    page.setDefaultTimeout(15000);
    await page.waitForFunction(() => typeof window.drive?.status === 'function' && document.querySelector('mfe-workspace-shell'));
    for (const row of BOARD_STATES.filter(row => only?.includes(row.board) && (!option('--stage') || row.stage === option('--stage')))) {
      try {
        if (row.packagedSetup ?? row.setup) await (row.packagedSetup ?? row.setup)(page);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        const name = frameName(row, theme);
        await page.screenshot({path: path.join(out, name)});
        results.push({board: row.board, stage: row.stage, theme, file: name, source: 'packaged'});
      } catch (error) { results.push({board: row.board, stage: row.stage, theme, file: null, errors: [String(error.message || error)]}); }
    }
  } finally { await remote.close(); }
  for (const row of results) console.log(`${row.file ? 'captured' : 'failed  '} ${row.board} ${row.stage ?? ''} ${theme}${row.errors ? ': ' + row.errors.join('; ') : ''}`);
  process.exit(results.every(row => row.file) ? 0 : 1);
}

const browser = await launchBrowser();
if (!browser) throw new Error('No Chromium-family browser could be launched.');
const server = await startShellServer();
const results = [];
try {
  for (const row of BOARD_STATES) {
    if (only?.length && !only.includes(row.board)) continue;
    for (const theme of themes) {
      const context = await browser.newContext({viewport: {width: 1440, height: 900}, colorScheme: theme, timezoneId: 'UTC', locale: 'en-GB'});
      await context.clock?.setFixedTime?.(new Date(NOW));
      const {page, errors, close} = await openShellPage({browser, origin: server.origin, width: 1440, height: 900, colorScheme: theme, state: row.state(), context,
        init: `try{localStorage.setItem('mfe.tour.v1',JSON.stringify({version:1,offered:true,tours:{}}))}catch{}`});
      try {
        if (row.setup) await row.setup(page);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        const name = frameName(row, theme);
        await page.screenshot({path: path.join(out, name)});
        results.push({board: row.board, stage: row.stage, theme, file: name, errors});
      } catch (error) {
        results.push({board: row.board, stage: row.stage, theme, file: null, errors: [String(error.message || error)]});
      } finally { await close(); }
    }
  }
} finally {
  await browser.close();
  await server.close();
}
await fs.writeFile(path.join(out, 'captures.json'), JSON.stringify({captured: results.filter(row => row.file).length, results}, null, 1) + '\n');
console.log(`Captured ${results.filter(row => row.file).length} of ${results.length} states into ${out}.`);
for (const row of results.filter(row => !row.file || row.errors.length)) console.log(`  ${row.board} ${row.stage ?? ''} ${row.theme}: ${row.errors.join('; ')}`);
