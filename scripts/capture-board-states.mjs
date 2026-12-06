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
  file('f1', 'Holiday 2026.mp4', 812e6, true, 10, '2026-12-04T09:14:00Z'),
  file('f2', 'Tax return.pdf', 2.4e6, true, 1, '2026-11-28T10:00:00Z'),
  // Recipes is a folder of 38 files; the table shows it as one folder row.
  ...Array.from({length: 38}, (_, i) => file(`r${i + 1}`, `Recipes/Recipe ${String(i + 1).padStart(2, '0')}.md`, Math.round(146e6 / 38), false, 1, '2026-11-21T10:00:00Z')),
  file('f4', 'Wedding album.zip', 1.6e9, false, 20, '2026-12-04T09:10:00Z'),
  file('f5', 'Notes.md', 12e3, true, 1, '2026-12-04T08:51:00Z'),
  file('f6', 'Budget.xlsx', 88e3, false, 1, '2026-12-02T10:00:00Z'),
  file('f7', 'Passport scan.png', 3.1e6, true, 1, '2026-10-19T10:00:00Z')
];

const sessions = locked => [
  {sessionId: 'e', driveName: 'Personal vault', driveLetter: 'E:', locked, mounted: !locked},
  {sessionId: 'f', driveName: 'Work archive', driveLetter: 'F:', locked: false, mounted: false},
  {sessionId: 'g', driveName: 'Family photos', driveLetter: 'G:', locked: true, mounted: false}
];

// A running upload as the native host reports it: bytes and files done of the total.
const UPLOAD = {operationId: 'op-upload', kind: 'import', state: 'running', bytesCompleted: 480e6, totalBytes: 1.6e9, completedFiles: 0, totalFiles: 1};

// The build line the app prints under the navigation rail: the package version and a fixed build time.
const BUILD = {version: '0.2.0', builtAt: '2026-12-04T09:12:00Z'};
const unlockedState = () => shellState({build: BUILD, sessionId: 'e', driveName: 'Personal vault', driveLetter: 'E:', locked: false, mounted: true,
  files: BOARD_FILES, sessions: sessions(false), operations: [UPLOAD], sync: {running: false, lastSync: '2026-12-04T09:18:00Z'}});
const lockedState = () => shellState({build: BUILD, sessionId: 'e', driveName: 'Personal vault', driveLetter: 'E:', locked: true, mounted: false,
  files: [], sessions: sessions(true), operations: [], sync: {running: false, lastSync: '2026-12-04T09:18:00Z'}});

// The versions the board lists for the selected file, newest first, as the native host returns them.
const BOARD_VERSIONS = `id => [{id: id + '-v3', timestampUtc: '2026-12-04T09:14:00Z', length: 812e6, isAvailable: true}, {id: id + '-v2', timestampUtc: '2026-12-02T18:40:00Z', length: 806e6, isAvailable: true}, {id: id + '-v1', timestampUtc: '2026-11-21T08:02:00Z', length: 790e6, isAvailable: true}]`;
const BOARD_INIT = `window.drive.listVersions = async ${BOARD_VERSIONS}; window.drive.cancelOperation = async () => {}; window.drive.registryStorageStatus = async () => ({configured: true, state: 'idle', sessionId: 'e', configuration: {repository: 'docker.io/example/personal-vault'}});`;
const selectFirstFile = async page => {
  await page.locator('#view-drive [role="row"], #view-drive tbody tr').filter({hasText: 'Holiday 2026.mp4'}).first().click();
  await page.waitForTimeout(400);
};

// The unlock card as the board shows it: a password typed (never submitted here) and automatic unlock ticked.
const typeBoardPassword = async page => {
  await page.locator('#unlock-password input').first().fill('correct horse battery');
  await page.locator('#unlock-auto').first().click();
  await page.locator('#unlock-password input').first().blur();
  await page.waitForTimeout(300);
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
// The packaged rows run in board order on one launch: locked, unlocking, unlocked, then Main after Open drive.
async function typeRealPassword(page) {
  await page.locator('#unlock-password input').first().fill(await testPassword('E:'));
  const auto = page.locator('#unlock-auto').first();
  if (!(await auto.evaluate(node => node.checked ?? node.selected ?? false))) await auto.click();
  await page.locator('#unlock-password input').first().blur();
  await page.waitForTimeout(300);
}
const packagedRows = {
  locked: async page => { await packagedPrelude(page, packagedTheme()); await typeRealPassword(page); await page.mouse.move(720, 895); },
  unlocking: async page => { await page.getByRole('button', {name: /Unlock and mount/}).first().click(); await page.mouse.move(720, 895); await page.waitForTimeout(250); },
  unlocked: async page => {
    // The engine reports unlocked before the drive is mounted; the board shows the mounted drive.
    await page.waitForFunction(() => window.drive.status().then(state => !state.locked && state.mounted), null, {timeout: 300000, polling: 2000});
    // Ticking Unlock automatically asks for consent before a drive key is saved; the capture declines.
    const consent = page.locator(':is(dialog,md-dialog,mfe-dialog)[open]').filter({hasText: 'Automatically unlock this drive?'});
    try { await consent.first().waitFor({state: 'visible', timeout: 5000}); await consent.first().getByText('Cancel', {exact: true}).first().click(); } catch {}
    await page.mouse.move(720, 895);
    await page.waitForFunction(() => document.getElementById('snackbar')?.hidden !== false, null, {timeout: 8000});
  },
  main: async page => {
    // The unlock leaves several things on screen at unpredictable times: the automatic unlock consent (declined
    // here), the clean-up reminder (snoozed on the test profile), the "is open" card and the unlock snackbar.
    // Settle them in one bounded loop until the drive's files are listed.
    const consent = page.locator(':is(dialog,md-dialog,mfe-dialog)[open]').filter({hasText: 'Automatically unlock this drive?'});
    const open = page.getByRole('button', {name: /Open drive/});
    const snooze = page.getByText('Remind me in 3 hours', {exact: true});
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) {
      if (await visible(consent)) { await consent.first().getByText('Cancel', {exact: true}).first().click().catch(() => {}); await page.waitForTimeout(500); continue; }
      if (await visible(snooze)) await snooze.first().click().catch(() => {});
      if (await page.evaluate(() => document.body.innerText.includes('Holiday 2026.mp4'))) break;
      if (await visible(open)) await open.first().click().catch(() => {});
      await page.waitForTimeout(1000);
    }
    if (!(await page.evaluate(() => document.body.innerText.includes('Holiday 2026.mp4')))) throw new Error('The drive files did not appear within three minutes.');
    await page.waitForFunction(() => document.getElementById('snackbar')?.hidden !== false, null, {timeout: 15000}).catch(() => {});
    await selectFirstFile(page);
  }
};

// Menu boards are compared on the menu itself (render-design-boards.mjs crops the board to its role="menu" elements).
// The app side opens the real menu the same way a person does and captures the menu surface and any open submenu.
const menuSurfaceBox = page => page.evaluate(() => {
  const host = document.querySelector('mfe-context-menu');
  const menu = host?.shadowRoot?.querySelector('md-menu');
  const surface = menu?.shadowRoot?.querySelector('.menu') || menu;
  const box = surface?.getBoundingClientRect?.();
  if (!box || !box.width || !box.height) return null;
  return {x: Math.floor(box.left), y: Math.floor(box.top), width: Math.ceil(box.right) - Math.floor(box.left), height: Math.ceil(box.bottom) - Math.floor(box.top)};
});
const settleMenu = async page => {
  await page.waitForFunction(() => document.querySelector('mfe-context-menu')?.shadowRoot?.querySelector('md-menu')?.open === true, null, {timeout: 10000});
  // The opening animation and the row cascade finish well inside this.
  await page.waitForTimeout(900);
  await page.mouse.move(2, 2);
};
// The boards show the whole menu; the window is made tall enough that the menu opens below the pointer without
// scrolling. A packaged window that cannot be resized keeps its size.
const tallWindow = async page => { try { if (!page.viewportSize() || page.viewportSize().height < 1400) { await page.setViewportSize({width: 1440, height: 1400}); await page.waitForTimeout(400); } } catch {} };
const openFileMenu = async page => {
  await tallWindow(page);
  const row = page.locator('#view-drive [role="row"], #view-drive tbody tr').filter({hasText: 'Holiday 2026.mp4'}).first();
  await row.waitFor({state: 'visible', timeout: 20000});
  await row.click({button: 'right'});
  await settleMenu(page);
};
// Empty workspace space: a point inside the main workspace that is not a row, a button or a field.
const openWorkspaceMenu = async page => {
  await tallWindow(page);
  const point = await page.evaluate(() => {
    const root = document.querySelector('mfe-main-workspace');
    const box = root.getBoundingClientRect();
    const busy = node => node?.closest?.('button,input,textarea,select,a,[role=tab],[role=row],tr,table,mfe-data-table,[data-file-id],md-list-item,md-menu-item,md-text-button,md-filled-button,md-outlined-button,md-filled-tonal-button,md-icon-button,md-outlined-text-field,md-switch,md-slider,md-checkbox');
    for (let y = box.bottom - 24; y > box.top + 120; y -= 16) for (let x = box.left + box.width * .5; x < box.right - 24; x += 24) {
      const hit = document.elementFromPoint(x, y);
      if (hit && root.contains(hit) && !busy(hit)) return {x, y};
    }
    return {x: box.left + box.width / 2, y: box.bottom - 40};
  });
  await page.mouse.click(point.x, point.y, {button: 'right'});
  await settleMenu(page);
};
// The board right-clicks the My drive tab.
const openTabMenuOnFirstTab = async page => {
  await tallWindow(page);
  const tab = page.locator('.dv-tab .dock-tab').filter({hasText: 'My drive'}).first();
  await tab.waitFor({state: 'visible', timeout: 20000});
  await tab.click({button: 'right'});
  await settleMenu(page);
};
// The Alt menu bar: Alt plus the underlined letter opens that menu, as a person does it.
const openAltMenu = letter => async page => {
  await tallWindow(page);
  await page.locator('#view-drive').first().waitFor({state: 'visible', timeout: 20000});
  // Nothing is clicked first: a click on the window could land on a navigation item and change the page.
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press(`Alt+${letter}`);
  await settleMenu(page);
};
// The toolbar dropdowns open from their own buttons; the drive dropdown is the title bar drive switcher. The Sort
// dropdown and the drive switcher exist only in narrower windows (wide windows sort by the column headers and show the
// drives as title bar tabs), so those rows use the window width where the app shows them.
const openDropdown = (selector, {width = 1440} = {}) => async page => {
  await tallWindow(page);
  if (width !== 1440) { try { await page.setViewportSize({width, height: 1400}); await page.waitForTimeout(600); } catch {} }
  const button = page.locator(selector).first();
  await button.waitFor({state: 'visible', timeout: 20000});
  await button.click();
  await settleMenu(page);
};
// The tray card is its own page in its own small window. The source loop serves that page with a stub of its preload
// bridge that hands it the same view the board shows; the window background stands in for the desktop behind it.
const TRAY_VIEW = {title: 'Material File Encryptor', unlocked: true, status: 'Unlocked · E:', progress: [], language: 'en', nonce: 'capture', origin: 'bottom',
  toggles: [{id: 'startup', label: 'Start with Windows', icon: 'startup', info: 'Opens the app in the tray when you sign in to Windows.', on: true, enabled: true},
    {id: 'sound', label: 'Sound effects', icon: 'volume', info: 'Plays short sounds for lock, unlock and backup.', on: true, enabled: true},
    {id: 'help', label: 'Help mode', icon: 'help', info: 'Shows a short explanation when you point at a control.', on: false, enabled: true}],
  sliders: [{id: 'volume', label: 'Sound volume', icon: 'volume', info: 'Volume for the app’s own sounds only.', value: 60, min: 0, max: 100, step: 5, enabled: true}],
  actions: [
    {id: 'open', label: 'Open Material File Encryptor', icon: 'open', detail: '', enabled: true, section: 0},
    {id: 'explorer', label: 'Open drive in File Explorer', icon: 'explorer', detail: 'E:', enabled: true, section: 0},
    {id: 'lock', label: 'Lock selected drive', icon: 'lock', detail: '', enabled: true, section: 1},
    {id: 'lock-all', label: 'Lock all drives', icon: 'lock', detail: '', enabled: true, section: 1},
    {id: 'backup', label: 'Back up now', icon: 'backup', detail: '', enabled: true, section: 1},
    {id: 'quit', label: 'Quit', icon: 'quit', detail: 'Ctrl+Q', enabled: true, section: 2}
  ],
  footer: {icon: 'cloud_done', text: 'Every change is backed up'}};
const openTrayCard = async page => {
  const origin = new URL(page.url()).origin;
  const theme = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  await page.setViewportSize({width: 392, height: 900});
  await page.addInitScript(view => {
    window.trayCard = {view: async () => view, act: () => {}, resize: () => {}, close: () => {}, onRefresh: () => () => {}};
  }, {...TRAY_VIEW, theme});
  await page.goto(origin + '/tray-card.html');
  await page.waitForSelector('.tray-action');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  await page.mouse.move(2, 890);
};
const trayCardBox = page => page.evaluate(() => {
  const box = document.querySelector('.tray-card')?.getBoundingClientRect();
  return box && box.width ? {x: Math.floor(box.left), y: Math.floor(box.top), width: Math.ceil(box.right) - Math.floor(box.left), height: Math.ceil(box.bottom) - Math.floor(box.top)} : null;
});
// Packaged: reach the unlocked drive with the app's own controls (the same route as the Main row), then open the menu.
const packagedMenu = open => async page => {
  await packagedPrelude(page, packagedTheme());
  await unlockDrive(page, 'E:');
  await packagedRows.main(page);
  await page.keyboard.press('Escape');
  await open(page);
};

// ----- Drive pages: Home, Available offline, History, Recycle Bin, Shared files, File details and the drive list -----
// Each page is opened the way a person opens it: the rail for the pages it lists, the workspace tab for the others.
// The source loop has no rail entry for a page whose feature is not registered, so it falls back to the shell's own
// activate(), which is what the tab does.
const RAIL_PAGES = {home: 'home', drive: 'drive', offline: 'offline', history: 'history', recycle: 'recycle'};
const PAGE_TABS = {shared: 'Shared files', details: 'File details'};
async function openPage(page, id) {
  await page.mouse.move(2, 2);
  if (RAIL_PAGES[id]) {
    const rail = page.locator(`mfe-navigation-rail [data-destination="${RAIL_PAGES[id]}"]`).first();
    if (await visible(rail)) { await rail.click(); await page.waitForTimeout(900); await page.mouse.move(2, 2); return; }
  }
  const tab = page.locator('.dv-tab .dock-tab').filter({hasText: PAGE_TABS[id] ?? id}).first();
  // A tab scrolled out of the strip cannot take a click; the shell then opens it the way the tab does.
  const clicked = await visible(tab) && await tab.click({timeout: 3000}).then(() => true, () => false);
  if (!clicked) await page.evaluate(([id, label]) => { const shell = document.querySelector('mfe-workspace-shell'); shell.model.openTab({id, label}); shell.activate(id); }, [id, PAGE_TABS[id] ?? id]);
  await page.waitForTimeout(900);
  await page.mouse.move(2, 2);
}
// The board rows as the native host returns them: newest first, with the sizes and times the boards print.
const HISTORY_ROWS = [
  {id: 'h1', path: 'Budget.xlsx', timestampUtc: '2026-12-04T08:40:00Z', length: 88e3, isAvailable: true, isDirectory: false},
  {id: 'h2', path: 'Holiday 2026.mp4', timestampUtc: '2026-12-02T18:40:00Z', length: 806e6, isAvailable: true, isDirectory: false},
  {id: 'h3', path: 'Notes.md', timestampUtc: '2026-12-02T11:02:00Z', length: 11e3, isAvailable: true, isDirectory: false},
  {id: 'h4', path: 'Tax return.pdf', timestampUtc: '2026-11-28T16:20:00Z', length: 2.3e6, isAvailable: true, isDirectory: false},
  {id: 'h5', path: 'Recipes/Recipe 01.md', timestampUtc: '2026-11-21T08:02:00Z', length: 4e3, isAvailable: true, isDirectory: false}
];
const RECYCLE_ROWS = [
  {id: 'r1', path: 'Old draft.docx', timestampUtc: '2026-11-28T10:00:00Z', length: 46e3, isAvailable: true, isDirectory: false},
  {id: 'r2', path: 'Screenshots', timestampUtc: '2026-11-24T10:00:00Z', length: 212e6, isAvailable: true, isDirectory: true},
  {id: 'r3', path: 'Invoice 0423.pdf', timestampUtc: '2026-11-19T10:00:00Z', length: 310e3, isAvailable: true, isDirectory: false},
  {id: 'r4', path: 'Trip plan.xlsx', timestampUtc: '2026-10-02T10:00:00Z', length: 64e3, isAvailable: true, isDirectory: false}
];
const SHARE_ROWS = [
  {id: 's1', name: 'Holiday 2026.mp4', size: 812e6, createdAt: '2026-12-04T09:30:00Z', state: 'active', passphrase: true},
  {id: 's2', name: 'Tax return.pdf', size: 2.4e6, createdAt: '2026-11-28T10:00:00Z', state: 'active', passphrase: false},
  {id: 's3', name: 'Budget.xlsx', size: 88e3, createdAt: '2026-11-21T10:00:00Z', state: 'active', passphrase: false},
  {id: 's4', name: 'Recipes.zip', size: 146e6, createdAt: '2026-10-02T10:00:00Z', state: 'revoked', passphrase: false}
];
// The share bridge is present before the app starts (the init scripts run after the bridge stub), so the Shared
// files page is registered.
const shareInit = ({rows = SHARE_ROWS, persistent = true} = {}) => `window.__boardShares=${JSON.stringify({entries: rows, persistent})};` +
  'Object.assign(window.drive,{shareList:async()=>JSON.parse(JSON.stringify(window.__boardShares)),shareCommand:async()=>({command:""}),shareRevoke:async()=>{},shareRevokeAll:async()=>({results:[]}),shareForget:async()=>{}});';
const withArchive = (history, recycled) => async page => page.evaluate(([history, recycled]) => {
  window.drive.history = async () => JSON.parse(JSON.stringify(history));
  window.drive.recycled = async () => JSON.parse(JSON.stringify(recycled));
}, [history, recycled]);
const lockedDrive = page => page.evaluate(() => window.pushState({locked: true, mounted: false, files: [], sessions: window.testState.sessions.map(row => row.sessionId === 'e' ? {...row, locked: true, mounted: false} : row)}));
const offlineOnly = files => files.map(row => ({...row, offline: false}));
const pageRow = (board, stage, id, {state = unlockedState, before = null, after = null, init = ''} = {}) => ({board, stage, state, init, setup: async page => {
  await withArchive(HISTORY_ROWS, RECYCLE_ROWS)(page);
  if (before) await before(page);
  await openPage(page, id);
  if (after) await after(page);
}});
// File details: Notes.md is the file the board shows; the native host returns its four versions and its activity.
const NOTES_VERSIONS = [{id: 'n4', entryId: 'f5', path: 'Notes.md', timestampUtc: '2026-12-04T08:51:00Z', length: 12e3, isAvailable: true, label: 'Draft for Sunday'},
  {id: 'n3', entryId: 'f5', path: 'Notes.md', timestampUtc: '2026-12-02T11:02:00Z', length: 11e3, isAvailable: true},
  {id: 'n2', entryId: 'f5', path: 'Notes.md', timestampUtc: '2026-11-30T21:15:00Z', length: 9.8e3, isAvailable: true},
  {id: 'n1', entryId: 'f5', path: 'Notes.md', timestampUtc: '2026-11-21T08:02:00Z', length: 4e3, isAvailable: false, label: 'First import'}];
const NOTES_ACTIVITY = [['edit', '2026-12-04T08:51:00Z', ''], ['label', '2026-12-04T08:52:00Z', 'Draft for Sunday'], ['sync', '2026-12-04T08:53:00Z', ''], ['restore', '2026-12-02T11:00:00Z', 'from Version 2'], ['rename', '2026-11-30T21:15:00Z', 'was Note.md'], ['import', '2026-11-21T08:02:00Z', '']]
  .map(([action, timestampUtc, detail], i) => ({id: 'a' + i, entryId: 'f5', action, timestampUtc, path: 'E:\Notes.md', detail}));
async function pickDetailsFile(page) {
  await page.evaluate(([versions, activity]) => {
    window.drive.listVersions = async () => JSON.parse(JSON.stringify(versions));
    window.drive.listActivity = async () => ({items: JSON.parse(JSON.stringify(activity)), nextCursor: null});
  }, [NOTES_VERSIONS, NOTES_ACTIVITY]);
  await page.locator('#view-details').getByRole('button', {name: /Notes.md/}).first().click();
  await page.waitForTimeout(900);
  await page.mouse.move(2, 2);
}
// offlineCount is the count the native host reports for the open drive: the four files kept on this PC.
const quietState = (patch = {}) => () => ({...unlockedState(), operations: [], offlineCount: 4, ...patch});
const DRIVE_PAGE_ROWS = [
  // Home
  pageRow('DrvHome', 'ready', 'home', {state: quietState()}),
  pageRow('DrvHome', 'backing-up', 'home', {state: quietState({operations: [{operationId: 'op-backup', kind: 'backup', state: 'running', bytesCompleted: 14, totalBytes: 23, completedFiles: 14, totalFiles: 23}]})}),
  pageRow('DrvHome', 'loading', 'home', {state: quietState(), before: page => page.evaluate(() => { window.drive.history = () => new Promise(() => {}); })}),
  pageRow('DrvHome', 'no-drives', 'home', {state: () => ({...lockedState(), sessions: [], sessionId: null, driveName: '', driveLetter: ''})}),
  // Available offline
  pageRow('DrvOffline', 'ready', 'offline', {state: quietState()}),
  pageRow('DrvOffline', 'removing', 'offline', {state: quietState()}),
  pageRow('DrvOffline', 'empty', 'offline', {state: quietState({files: offlineOnly(BOARD_FILES)})}),
  pageRow('DrvOffline', 'locked', 'offline', {state: lockedState}),
  // History
  pageRow('DrvHistory', 'ready', 'history', {state: quietState()}),
  pageRow('DrvHistory', 'restoring', 'history', {state: quietState()}),
  pageRow('DrvHistory', 'empty', 'history', {state: quietState(), before: withArchive([], RECYCLE_ROWS)}),
  pageRow('DrvHistory', 'locked', 'history', {state: lockedState}),
  // Recycle Bin
  pageRow('DrvRecycle', 'ready', 'recycle', {state: quietState()}),
  pageRow('DrvRecycle', 'emptying', 'recycle', {state: quietState()}),
  pageRow('DrvRecycle', 'empty', 'recycle', {state: quietState(), before: withArchive(HISTORY_ROWS, [])}),
  pageRow('DrvRecycle', 'locked', 'recycle', {state: lockedState}),
  // Shared files
  pageRow('DrvShared', 'ready', 'shared', {state: quietState(), init: shareInit()}),
  pageRow('DrvShared', 'revoking', 'shared', {state: quietState(), init: shareInit()}),
  pageRow('DrvShared', 'empty', 'shared', {state: quietState(), init: shareInit({rows: []})}),
  pageRow('DrvShared', 'memory-only', 'shared', {state: quietState(), init: shareInit({persistent: false})}),
  pageRow('DrvShared', 'revoke-unconfirmed', 'shared', {state: quietState(), init: shareInit()}),
  // File details
  pageRow('DrvFileDetails', 'versions', 'details', {state: quietState(), after: pickDetailsFile}),
  pageRow('DrvFileDetails', 'activity', 'details', {state: quietState(), after: async page => { await pickDetailsFile(page); await page.locator('#view-details [role=tab]').filter({hasText: 'Activity'}).first().click(); await page.waitForTimeout(700); await page.mouse.move(2, 2); }}),
  pageRow('DrvFileDetails', 'compare', 'details', {state: quietState(), after: async page => { await pickDetailsFile(page); const boxes = page.locator('#view-details .file-details-row input[type=checkbox], #view-details .file-details-row md-checkbox'); for (const index of [0, 1]) await boxes.nth(index).click().catch(() => {}); await page.locator('#view-details').getByText(/Preview|compare/i).first().click().catch(() => {}); await page.waitForTimeout(700); await page.mouse.move(2, 2); }}),
  pageRow('DrvFileDetails', 'no-file', 'details', {state: quietState()}),
  // The drive list: the app lists every drive under the unlock card while the open drive is locked.
  pageRow('DrvDriveList', 'locked', 'drive', {state: () => ({...lockedState(), operations: []})}),
  pageRow('DrvDriveList', 'folder-menu', 'drive', {state: () => ({...lockedState(), operations: []}), after: async page => {
    await page.locator('.drive-row-folders').first().click();
    await settleMenu(page);
  }})
];

/** One row per board frame. `setup` runs after the fixture page opens; `packagedSetup` drives the built app. */
export const BOARD_STATES = [
  {board: 'Main', stage: null, state: unlockedState, setup: selectFirstFile,
    packagedOrder: 4, packagedSetup: packagedRows.main},
  {board: 'Unlock', stage: 'locked', state: lockedState, setup: typeBoardPassword, packagedOrder: 1, packagedSetup: packagedRows.locked},
  {board: 'Unlock', stage: 'unlocking', state: lockedState, packagedOrder: 2, packagedSetup: packagedRows.unlocking, setup: async page => {
    await page.evaluate(() => { window.drive.unlock = () => new Promise(() => {}); });
    await typeBoardPassword(page);
    await page.getByRole('button', {name: /Unlock and mount/}).first().click();
    await page.mouse.move(720, 895);
    await page.waitForTimeout(600);
  }},
  // Unlocked: the unlock from the card succeeds; the card shows what is ready until Open drive is chosen.
  {board: 'Unlock', stage: 'unlocked', state: lockedState, packagedOrder: 3, packagedSetup: packagedRows.unlocked, setup: async page => {
    await page.evaluate(files => {
      window.drive.unlock = async () => { const sessions = window.testState.sessions.map(row => row.sessionId === 'e' ? {...row, locked: false, mounted: true} : row); return window.pushState({locked: false, mounted: true, files, sessions}); };
    }, BOARD_FILES);
    await typeBoardPassword(page);
    await page.getByRole('button', {name: /Unlock and mount/}).first().click();
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.mouse.move(720, 895);
    // The "Drive unlocked." snackbar leaves after 5.5 s; the board shows the card after it has gone.
    await page.waitForFunction(() => document.getElementById('snackbar')?.hidden !== false, null, {timeout: 8000});
    await page.waitForTimeout(400);
  }},
  // Context menus, captured as the menu surface only (crop) and named <Board>--menu--<theme>.png.
  {board: 'ContextFile', stage: 'menu', state: unlockedState, setup: openFileMenu, crop: menuSurfaceBox, packagedOrder: 5, packagedSetup: packagedMenu(openFileMenu)},
  {board: 'ContextWorkspace', stage: 'menu', state: unlockedState, setup: openWorkspaceMenu, crop: menuSurfaceBox, packagedOrder: 6, packagedSetup: packagedMenu(openWorkspaceMenu)},
  {board: 'ContextTab', stage: 'menu', state: unlockedState, setup: openTabMenuOnFirstTab, crop: menuSurfaceBox, packagedOrder: 7, packagedSetup: packagedMenu(openTabMenuOnFirstTab)},
  // The Alt menu bar, one frame per menu: <Board>--menu-<menu>--<theme>.png.
  ...[['file', 'f'], ['edit', 'e'], ['view', 'v'], ['drive', 'd'], ['tools', 't'], ['help', 'h']].map(([name, letter], index) => (
    {board: 'AltMenuBar', stage: `menu-${name}`, state: unlockedState, setup: openAltMenu(letter), crop: menuSurfaceBox, packagedOrder: 8 + index / 10, packagedSetup: packagedMenu(openAltMenu(letter))})),
  // The toolbar dropdowns and the title bar drive switcher, one frame per dropdown.
  ...[['new', '#new-button'], ['sort-by', '#sort-button', {width: 540}], ['filter', '#filter-button'], ['more', '#more-button'], ['drive', '#drive-switcher', {width: 800}]].map(([name, selector, options], index) => (
    {board: 'Dropdowns', stage: `menu-${name}`, state: unlockedState, setup: openDropdown(selector, options), crop: menuSurfaceBox, packagedOrder: 9 + index / 10, packagedSetup: packagedMenu(openDropdown(selector, options))})),
  // The tray card, cropped to the card. Packaged capture needs the tray icon, which a page cannot click, so it has none.
  {board: 'TrayMenu', stage: 'menu', state: unlockedState, setup: openTrayCard, crop: trayCardBox},
  ...DRIVE_PAGE_ROWS
];

export const NOW_FIXED = NOW;
export const BOARD_INIT_SCRIPT = () => BOARD_INIT;
const frameName = (row, theme) => `${row.board}${row.stage ? '--' + row.stage : ''}--${theme}.png`;

// Importing this module for its BOARD_STATES (for example from an inspection script) skips the capture run.
if (process.env.BOARD_STATES_IMPORT_ONLY) { /* rows only */ } else {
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
    for (const row of BOARD_STATES.filter(row => only?.includes(row.board) && (!option('--stage') || row.stage === option('--stage'))).sort((a, b) => (a.packagedOrder ?? 9) - (b.packagedOrder ?? 9))) {
      try {
        if (row.packagedSetup ?? row.setup) await (row.packagedSetup ?? row.setup)(page);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        const name = frameName(row, theme);
        // CSS scale: the boards are CSS-pixel frames; the app window runs at the display scale.
        const clip = row.crop ? await row.crop(page) : null;
        if (row.crop && !clip) throw new Error('The menu did not open.');
        await page.screenshot({path: path.join(out, name), scale: 'css', ...(clip ? {clip} : {})});
        if (row.crop) await page.keyboard.press('Escape');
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
        init: `try{localStorage.setItem('mfe.tour.v1',JSON.stringify({version:1,offered:true,tours:{}}))}catch{}${row.init ?? ''}${BOARD_INIT}`});
      try {
        if (row.setup) await row.setup(page);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        const name = frameName(row, theme);
        const clip = row.crop ? await row.crop(page) : null;
        if (row.crop && !clip) throw new Error('The menu did not open.');
        await page.screenshot({path: path.join(out, name), ...(clip ? {clip} : {})});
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
}
