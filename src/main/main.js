import { squirrelHandled } from './squirrel-hook-entry.js';
import {createProfileAuthenticationDialog} from './profile-authentication-dialog.js';
import {createBrowserConfirmPrompt} from './browser-confirm-prompt.js';
import {readRuntimeAccessibility} from './startup-photo-service.js';
import { selectVerificationRestartContext } from './verification-restart-context.js';
import { readFileSync, createReadStream } from 'node:fs';
import { app, autoUpdater, BrowserWindow, desktopCapturer, dialog, ipcMain, Menu, net, powerMonitor, safeStorage, screen, shell, Tray } from 'electron'
import { createMaterialDialogs, materialDialogPaths } from './material-dialog.js'
import { describePending, shutdownPrompt } from './shutdown-pending.js';
import { createTrayNotice } from './tray-notice.js';
import { createTrayCard, trayCardPaths } from './tray-card.js';
import { createWindowCloseHandler, closeChoiceFromResponse } from './window-close.js';
import { randomBytes, createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { exportDialogOptions, chosenExportPath } from './export-dialog.js';
import { NativeClient } from './native-client.js';
import { VaultSessions } from './vault-sessions.js';
import { createVaultSessionSettings } from './vault-session-settings.js';
import { createVaultImageService } from './vault-image-service.js';
import { createRegistrySyncService, BACKUP_PART_SIZE_BYTES } from './registry-sync-service.js';
import { exportRegistryStorage } from './registry-storage-export.js';
import { createRegistryLogin } from './registry-login.js';
import { createRegistryBackupAll } from './registry-backup-all.js';
import { createTagDates } from './auto-backup/tag-dates.js';
import { createAutoBackupSettings } from './auto-backup/settings.js';
import { createAutoBackup } from './auto-backup/controller.js';
import { finishBackupBeforeQuit } from './auto-backup/quit-flush.js';
import { AUTO_BACKUP_METHODS, dispatchAutoBackup } from './auto-backup/ipc.js';
import { createRegistryBackground } from './registry-background.js';
import { createDockerImageTransport } from './vault-image-docker.js';
import { guardLiveRegistryProvider, registryVerificationDestination } from './registry-verification.js';
import { createRegistryConflictRequests, REGISTRY_CONFLICT_METHODS } from './registry-conflict-requests.js';
import { createVaultImageRequests, VAULT_IMAGE_METHODS } from './vault-image-requests.js';
import { createDriveLocations } from './drive-locations.js';
import { createHubCatalog } from './hub-catalog.js';
import { createHubRegistryReader } from './hub-registry-reader.js';
import { createHubDriveRequests, HUB_DRIVE_METHODS } from './hub-drive-requests.js';
import { createSplitStorageService } from './split-storage/service.js';
import { createForgeToolResolver, captureActiveForgeCredential } from './forge-transport.js';
import { createBootstrapStore, bootstrapFolder } from './data-folders/bootstrap.js';
import { chooseProfileFolder } from './data-folders/startup.js';
import { createDataFolderService } from './data-folders/service.js';
import { DATA_FOLDER_METHODS, dispatchDataFolders } from './data-folders/ipc.js';
import { createGitRunner, createSettledRecorder, recordSettledChange, PROFILE_IGNORE, SAVE_IGNORE } from './data-folders/profile-history.js';
import { GITHUB_SIGN_IN_METHODS, createGithubSignIn, dispatchGithubSignIn, githubToolEnvironment } from './split-storage/github-sign-in.js';
import { GITHUB_REPOSITORY_BROWSER_METHODS, createGithubRepositoryBrowser, dispatchGithubRepositoryBrowser } from './split-storage/github-repository-browser.js';
import { createCheapLfsRepositoryProvisioner } from './split-storage/cheap-lfs-repository.js';
import { SPLIT_STORAGE_METHODS, dispatchSplitStorage, attachPartHydration } from './split-storage/ipc.js';
import { validateRequest, validateFeatureRequest, validateWorkflowAdmission, trustedFrame } from './validation.js';
import { parseVocabulary, MAX_VOCABULARY_BYTES } from '../shared/personal-vocabulary.js';
import { createFeatureServices } from './feature-services.js';
import { createToolboxHost } from './toolbox-host.js';
import {MODEL_STARTUP_NOT_STARTED} from './model-startup-readiness.js';
import { createLocalAdapter } from './local-adapter.js';
import { explorerCopyPath } from './explorer-command.js';
import { createUpdateService } from './update-service.js';
import { createUpdateProgress } from './update-progress.js';
import { createRestartPreparation } from './restart-preparation.js';
import { createBrowserHandoffLifecycle } from './browser-native-host.js';
import { repairNativeHostRegistration, fixedManifestDirectory } from './browser-host-registration.js';
import { DEFAULT_DRIVE_NAME, normalizeDriveName } from '../shared/drive-name.js';
import { startupUnlockRequests } from './startup-unlock.js';
import { createPairingCodes } from './browser-pairing-code.js';
import { createSessionEnd } from './session-end.js';
import { createShareService } from './share/share-service.js';
import { createShareListStore, safeStorageProtection } from './share/share-list-store.js';
import { SHARE_METHODS, dispatchShare, receiveArgument } from './share/ipc.js';
import { createHostingService } from './file-hosting/hosting-service.js';
import { createHostingStore } from './file-hosting/hosting-store.js';
import { HOSTING_METHODS, dispatchHosting } from './file-hosting/ipc.js';
import { createDriveAppearanceStore, readVaultId, validateAppearanceImage, APPEARANCE_LIMITS } from './drive-appearance/appearance-store.js';
import { APPEARANCE_METHODS } from './drive-appearance/ipc.js';
import { driveStorageSpace } from './drive-storage-space.js';
import { execFile as execFileCallback, spawn as spawnProcess } from 'node:child_process';
import { promisify } from 'node:util';
import { networkInterfaces } from 'node:os';

import { desktopIconPath, brandedBrowserWindow } from './desktop-icons.js';
import { installBandwidthFetch, loadBandwidthSettings, bandwidthStatus, saveBandwidthSettings } from './bandwidth-limiter.js';

installBandwidthFetch();

const directory = path.dirname(fileURLToPath(import.meta.url));
const desktopIcon = desktopIconPath({packaged: app.isPackaged, resourcesPath: process.resourcesPath, applicationRoot: path.resolve(directory, '../..')});
const DesktopBrowserWindow = brandedBrowserWindow(BrowserWindow, desktopIcon);
const rendererPath = path.resolve(directory, '../renderer/index.html');
// Message boxes render as Material dialogs in main-owned windows; file pickers stay native.
const materialDialogs = createMaterialDialogs({ BrowserWindow: DesktopBrowserWindow, ipcMain, nativeDialog: dialog, ...materialDialogPaths(directory), getTheme: async parent => { const source = parent ?? window; if (!source || source.isDestroyed()) return null; return source.webContents.executeJavaScript('document.documentElement.dataset.theme || ""', true); }, getLanguage: async parent => { const source = parent ?? window; if (!source || source.isDestroyed()) return null; return source.webContents.executeJavaScript('document.documentElement.getAttribute("data-control-language") || ""', true); }, onError: error => console.error('Material dialog fell back to the native dialog:', error?.message) });
const uiDialog = Object.freeze({ showMessageBox: (...args) => materialDialogs.showMessageBox(...args), showOpenDialog: (...args) => dialog.showOpenDialog(...args), showSaveDialog: (...args) => dialog.showSaveDialog(...args), showErrorBox: (...args) => dialog.showErrorBox(...args) });
const toolbox=createToolboxHost({dialog:Object.freeze({showOpenDialog:(...args)=>dialog.showOpenDialog(...args),showSaveDialog:(...args)=>dialog.showSaveDialog(...args)}),getWindow:()=>window,desktopCapturer,emit:(feature,data)=>{if(window&&!window.isDestroyed())window.webContents.send('feature:event',feature,data);}});
const nativeProfileDialog=createProfileAuthenticationDialog({BrowserWindow:DesktopBrowserWindow,ipcMain,directory,getWindow:()=>window,getLanguage:async()=>window&&!window.isDestroyed()?window.webContents.executeJavaScript('document.documentElement.getAttribute("data-control-language")',true):'en',getTheme:async()=>window&&!window.isDestroyed()?window.webContents.executeJavaScript('document.documentElement.dataset.theme',true):'system'});
const browserConfirm=createBrowserConfirmPrompt({showMessageBox:(...args)=>materialDialogs.showMessageBox(...args),getWindow:()=>window,getLanguage:async()=>window&&!window.isDestroyed()?window.webContents.executeJavaScript('document.documentElement.getAttribute("data-control-language")',true):'en'});
const rendererURL = pathToFileURL(rendererPath).href;
const testMode = !app.isPackaged && process.argv.includes('--desktop-check');
const restartContext = selectVerificationRestartContext({ executable: process.execPath, packaged: app.isPackaged, version: app.getVersion(), readBuildMetadata: () => JSON.parse(readFileSync(path.resolve(directory, '../shared/build-metadata.json'), 'utf8')) });
if (restartContext) {
  const declaredProfile = process.argv.find(argument => argument.startsWith('--verification-profile='))?.slice('--verification-profile='.length);
  if (declaredProfile && declaredProfile !== restartContext.profile) throw new Error('Verification profile does not match restart context.');
  if (app.commandLine.hasSwitch('remote-debugging-pipe')) throw new Error('Verification debugging transport does not match restart context.');
  const declaredPort = app.commandLine.getSwitchValue('remote-debugging-port');
  const declaredHost = app.commandLine.getSwitchValue('remote-debugging-address');
  if ((declaredPort && declaredPort !== String(restartContext.debugPort)) || (declaredHost && declaredHost !== restartContext.debugHost)) throw new Error('Verification debugging does not match restart context.');
  app.commandLine.appendSwitch('remote-debugging-address', restartContext.debugHost);
  app.commandLine.appendSwitch('remote-debugging-port', String(restartContext.debugPort));
}
const verificationProfile = restartContext?.profile || process.argv.find(argument => argument.startsWith('--verification-profile='))?.slice('--verification-profile='.length);
if (verificationProfile) {
  if ((!restartContext && !process.argv.includes('--desktop-check')) || !path.isAbsolute(verificationProfile)) throw new Error('Verification requires an explicit absolute profile directory and desktop-check mode.');
  app.setPath('userData', verificationProfile);
} else if (testMode) app.setPath('userData', path.resolve('out/desktop-profile'));
// The chosen profile folder is read here, before anything opens a file in the user-data folder. Verification and
// desktop-check runs above keep their own explicit profiles and never read the person's folder choice.
const defaultUserData = app.getPath('userData');
const foldersBootstrap = createBootstrapStore({ folder: bootstrapFolder(app.getPath('appData')) });
if (!verificationProfile && !testMode) {
  // A pending profile move runs only in the instance that holds the single-instance lock on the live profile.
  await chooseProfileFolder({ store: foldersBootstrap, defaultFolder: defaultUserData, lockAllowed: !squirrelHandled,
    setUserData: folder => { if (folder !== app.getPath('userData')) app.setPath('userData', folder); },
    requestLock: () => app.requestSingleInstanceLock(), releaseLock: () => app.releaseSingleInstanceLock() });
}
const verificationMode = Boolean(restartContext || verificationProfile && process.argv.includes('--desktop-check'));
const registryTestDestination = registryVerificationDestination({ argv: process.argv, verificationMode, profile: verificationProfile });
function startupReadbackOptions(executable) {
  // The pinned Windows runtime parses the lookup path as a command line.
  // Quote only the getter input so spaces remain part of the executable path.
  const bare = executable.startsWith('"') && executable.endsWith('"') ? executable.slice(1, -1) : executable;
  return { path: '"' + bare + '"', args: ['--startup'] };
}
function createVerificationStartup() {
  // Isolated verification never registers a login item, including on shutdown.
  // This reports suppression, not a successful native startup-toggle check.
  const read = () => ({ verificationOnly: true, enabled: false, originalEnabled: false, restored: true, mutationSuppressed: true, reason: 'VERIFICATION_STARTUP_DISABLED' });
  return { read, restore: read };
}
let verificationStartup;
function applyStartup(enabled) {
  if (verificationMode) return;
  if (app.isPackaged && process.platform === 'win32') app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath, args: ['--startup'] });
}
function startupRegistration() {
  if (verificationMode) return (verificationStartup || createVerificationStartup()).read();
  if (process.platform !== 'win32') return { enabled: false, verificationOnly: false, restored: false };
  const settings = app.getLoginItemSettings(startupReadbackOptions(process.execPath));
  return { enabled: settings.openAtLogin, verificationOnly: false, restored: false };
}
const configPath = () => path.join(app.getPath('userData'), 'preferences.json');
const sessionMarkerPath = () => path.join(app.getPath('userData'), 'session-open.json');
// One-time, non-blocking tray balloon the first time closing the window leaves the app running in the tray.
const trayNotice = createTrayNotice({
  markerPath: () => path.join(app.getPath('userData'), 'tray-notice-shown.json'),
  getLanguage: async () => window && !window.isDestroyed() ? window.webContents.executeJavaScript('document.documentElement.getAttribute("data-control-language") || ""', true) : 'en',
  show: ({title, content}) => { if (tray && typeof tray.displayBalloon === 'function') tray.displayBalloon({title, content, iconType: 'info', noSound: true}); }
});
// Profile and save folder choices (Settings, Folders). The profile folder is switched at the next start by the
// bootstrap code above; the save folder is only the default destination for files this application saves.
function createDataFolderServiceForApp() {
  const applicationRoot = path.resolve(directory, '../..');
  const toolsDirectory = applicationRoot.endsWith('.asar') ? path.join(path.dirname(applicationRoot), 'tools') : path.join(applicationRoot, 'out', 'tools');
  const resolveGit = createForgeToolResolver(toolsDirectory);
  const run = createGitRunner({ resolveGit: () => resolveGit('git') });
  const profileRecorder = createSettledRecorder({ record: reason => recordSettledChange({ folder: app.getPath('userData'), run, reason, ignoreLines: PROFILE_IGNORE }) });
  const saveRecorder = createSettledRecorder({ record: async reason => { const chosen = (await foldersBootstrap.read()).saveFolder; return chosen ? recordSettledChange({ folder: chosen, run, reason, ignoreLines: SAVE_IGNORE }) : { committed: false }; } });
  const rows = () => [...vaultSessions.rows.values()];
  return createDataFolderService({
    store: foldersBootstrap, defaultProfile: defaultUserData, liveProfile: app.getPath('userData'), defaultSave: () => app.getPath('documents'),
    profileRecorder, saveRecorder,
    context: () => ({
      installFolders: [path.dirname(process.execPath), process.resourcesPath, applicationRoot, ...(app.isPackaged ? [path.resolve(path.dirname(process.execPath), '..')] : [])].filter(Boolean),
      systemFolders: [process.env.SystemRoot, process.env.WINDIR, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramData].filter(Boolean),
      vaultFolders: rows().flatMap(row => [row.state.storageDir, row.preferences.storageDir]).filter(Boolean),
      cacheFolders: [path.join(app.getPath('userData'), 'Drives'), path.join(app.getPath('userData'), 'VaultCaches'), path.join(app.getPath('userData'), 'EncryptedCache'), ...rows().flatMap(row => [row.state.cacheDir, row.preferences.cacheDir])].filter(Boolean),
      mountedDrives: rows().filter(row => row.state.mounted && row.state.driveLetter).map(row => row.state.driveLetter),
    }),
    pickFolder: async which => { const picked = await uiDialog.showOpenDialog(window, { title: which === 'profile' ? 'Choose the profile folder · 選擇個人檔案資料夾' : 'Choose the save folder · 選擇儲存資料夾', properties: ['openDirectory', 'createDirectory'] }); return picked.canceled ? null : picked.filePaths[0] ?? null; },
    verifyHistory: async (oldFolder, newFolder) => {
      try { await fs.stat(path.join(oldFolder, '.git')); } catch { return true; }
      try { const head = await run(['rev-parse', 'HEAD'], { cwd: oldFolder }); await run(['rev-parse', '--verify', '--quiet', `${head}^{commit}`], { cwd: newFolder }); return true; } catch { return false; }
    },
  });
}
const selectedImports = new Set();
const selectedExports = new Set();
const selectedExportFolders = new Set();
let sessionEnd, window, tray, helper, features, localAdapter, browserHandoff, updates, shuttingDown = false, operation = null, quitPending = false, updateInstallLease = false, updateLanguage = 'en';
let cachedStartupRegistration = { enabled: false, verificationOnly: false, restored: false };
const buildMetadata = { version: app.getVersion(), builtAt: null };
let preferences = { startup: true, autoUnlock: false, driveLetter: 'M:', driveName: DEFAULT_DRIVE_NAME, transport: 'folder', historyRetentionDays: null, performanceMode: 'responsive' };
let state = { locked: true, mounted: false, files: [], availableDriveLetters: [], sync: { running: false, lastSync: null, error: null }, driver: { available: false, checking: true, error: 'Checking WinFsp availability.' } };
const vaultSessions = new VaultSessions({ initialState: state, initialPreferences: preferences, cacheRoot: id => path.join(app.getPath('userData'), 'VaultCaches', id) });
const sessionSettings = createVaultSessionSettings({ filePath: () => path.join(app.getPath('userData'), 'vault-sessions.json') });
let sessionSettingsError = null;
const vaultImages = createVaultImageService({ workRoot: path.join(app.getPath('userData'), 'VaultImages'), nativeRequest: (method, params, sessionId) => vaultSessions.request(method, params, sessionId) });
const imageRequest = createVaultImageRequests({ service: vaultImages, confirm: options => uiDialog.showMessageBox(window, options), available: () => Boolean(helper) && !verificationMode && !testMode, exiting: () => quitPending || shuttingDown || updateInstallLease });
const registryRoot = path.join(app.getPath('userData'), 'RegistrySync');
const registryDocker = guardLiveRegistryProvider(createDockerImageTransport(), verificationMode || testMode);
const registryLogin = createRegistryLogin({ transport: registryDocker, openPage: url => shell.openExternal(url), packaged: app.isPackaged, resourcesPath: process.resourcesPath });
const autoBackupSettings = createAutoBackupSettings({ file: path.join(registryRoot, 'auto-backup.json') });
// A drive's icon and banner: local copies here, published unencrypted beside its backups (the person confirms that).
const driveAppearance = createDriveAppearanceStore({ root: path.join(app.getPath('userData'), 'drive-appearance') });
const registrySync = createRegistrySyncService({ root: registryRoot, uploadProtection: registryTestDestination ? null : safeStorageProtection(safeStorage), onChanged: () => hubCatalog.invalidate(), appearance: vaultId => driveAppearance.get(vaultId),
  retention: () => autoBackupSettings.peek().retention,
  testDestination: registryTestDestination,
  contexts: id => id === undefined ? [...vaultSessions.rows] : (() => { const row = vaultSessions.rows.get(id); return row && { storageDir: row.state.storageDir || row.preferences.storageDir, transport: row.preferences.transport || 'folder', driveName: row.state.driveName || row.preferences.driveName }; })(),
  nativeRequest: (method, params, id) => vaultSessions.request(method, params, id),
  authorize: registryTestDestination ? null : (repository, signal, visibility) => registryDocker.registryAuthorization(repository, signal, visibility),
  createContinuation: registryTestDestination ? null : (repository, signal, visibility) => registryDocker.ensureContinuationRepository(repository, signal, visibility),
  // Old snapshots of a drive are removed after each verified backup, by digest, with a delete-scoped token.
  authorizeDelete: registryTestDestination ? null : (repository, signal, visibility) => registryDocker.registryBackupDeleteAuthorization(repository, signal, visibility),
  deleteTag: registryTestDestination ? null : (repository, tag, signal) => registryDocker.deleteSnapshotTag(repository, tag, signal),
  tagDates: registryTestDestination ? null : createTagDates((pathname, signal) => registryDocker.hubGet(pathname, signal)),
  chooseRestore: () => chooseRestoreParent(),
  backgroundRegistration: createRegistryBackground({ root: registryRoot, executable: process.execPath, packaged: app.isPackaged && !verificationMode && Boolean(fixedManifestDirectory(process.execPath)) }) });
async function chooseRestoreParent() { const result = await uiDialog.showOpenDialog(window, { title: 'Choose a parent folder for a new restored vault · 選擇還原磁碟嘅上層資料夾', properties: ['openDirectory', 'createDirectory'] }); if (result.canceled) return null; return safeDestination(result.filePaths[0], [...vaultSessions.rows.values()].flatMap(row => [row.state.storageDir, row.preferences.storageDir, row.state.cacheDir, row.preferences.cacheDir])); }
const dataFolders = createDataFolderServiceForApp();
const driveLocations = createDriveLocations({ root: () => path.join(app.getPath('userData'), 'Drives'), validate: folder => safeDestination(folder, []) });
const hubCatalog = createHubCatalog({
  hub: { get: (pathname, signal) => registryDocker.hubGet(pathname, signal) },
  reader: createHubRegistryReader({ authorize: (repository, signal) => registryDocker.registryPullAuthorization(repository, signal) }),
  account: async signal => { const inspection = await registryDocker.inspectRegistrySignIn(signal); if (inspection?.state === 'signed-in' && inspection.account) return inspection.account; const error = Error('Sign in to Docker Hub first.'); error.code = ['missing', 'stale'].includes(inspection?.state) ? 'SIGN_IN_REQUIRED' : 'PROVIDER_UNAVAILABLE'; throw error; } });
const hubDrive = createHubDriveRequests({ locations: driveLocations, catalog: hubCatalog, docker: registryDocker, workRoot: path.join(registryRoot, 'hub-restore'), chooseParent: () => chooseRestoreParent(), openFolder: folder => openPath(folder) });
const registryBackupAll = createRegistryBackupAll({ docker: registryDocker, sync: registrySync,
  drives: () => [...vaultSessions.rows].map(([sessionId, { state: row, preferences: saved }]) => ({ sessionId, locked: row.locked !== false,
    name: (row.locked !== false ? saved.driveName || row.driveName : row.driveName || saved.driveName) || '', letter: (row.locked !== false ? saved.driveLetter || row.driveLetter : row.driveLetter) || '',
    storageDir: row.storageDir || saved.storageDir || '', transport: saved.transport || 'folder' })) });
// Automatic backup decides when each drive backs up; the registry sync service above does the work.
const autoBackup = createAutoBackup({ sync: registrySync, docker: registryDocker, settings: autoBackupSettings,
  drives: () => [...vaultSessions.rows].map(([sessionId, { state: row, preferences: saved }]) => ({ sessionId,
    name: (row.locked !== false ? saved.driveName || row.driveName : row.driveName || saved.driveName) || '', storageDir: row.storageDir || saved.storageDir || '', transport: saved.transport || 'folder' })),
  online: () => net.isOnline(), busy: () => registryBackupAll.pending || splitStorage.pending || shareService.pending });
// The native status carries a history revision per drive that grows with every saved change (the general revision
// also moves when the drive commits to storage on its own, so it would trigger backups that change nothing).
const driveRevisions = new Map();
function noteDriveStatus(sessionId, result) {
  if (!sessionId || !result || typeof result.locked !== 'boolean') return;
  const previous = driveRevisions.get(sessionId);
  const revision = Number.isSafeInteger(result.historyRevision) ? result.historyRevision : -1;
  driveRevisions.set(sessionId, { revision, locked: result.locked });
  if (!previous) return;
  if (!result.locked && revision > previous.revision && previous.revision >= 0) void autoBackup.noteChange(sessionId).catch(() => {});
  if (result.locked && previous.locked === false) void autoBackup.noteLock(sessionId).catch(() => {});
}
const splitContext = row => row && { storageDir: row.state.storageDir || row.preferences.storageDir, cacheDir: row.state.cacheDir || row.preferences.cacheDir,
  transport: row.preferences.transport || 'folder', locked: row.state.locked !== false, mountedDrive: row.state.mounted ? row.state.driveLetter : null,
  busy: Boolean(row.state.sync?.running || row.state.operation || (row.state.operations || []).some(item => ['queued', 'running', 'cancelling'].includes(item.state))) };
// The same bundled tool Cheap LFS uploads with also runs its guided sign-in.
const githubToolsDirectory = () => { const applicationRoot = path.resolve(directory, '../..'); return applicationRoot.endsWith('.asar') ? path.join(path.dirname(applicationRoot), 'tools') : path.join(applicationRoot, 'out', 'tools'); };
const resolveGithubTool = name => createForgeToolResolver(githubToolsDirectory())(name);
const githubSignIn = createGithubSignIn({ resolveTool: resolveGithubTool, openPage: url => shell.openExternal(url) });
const githubRepositoryBrowser = createGithubRepositoryBrowser({ resolveTool: resolveGithubTool });
const splitStorage = createSplitStorageService({
  contexts: id => id === undefined ? [...vaultSessions.rows.values()].map(splitContext) : splitContext(vaultSessions.rows.get(id)),
  nativeRequest: (method, params, id) => vaultSessions.request(method, params, id),
  pickFolder: async () => { const picked = await uiDialog.showOpenDialog(window, { title: 'Choose a folder for split storage · 選擇分散存放嘅資料夾', properties: ['openDirectory', 'createDirectory'] }); return picked.canceled ? null : picked.filePaths[0] ?? null; },
  authorize: (repository, signal, visibility) => registryDocker.registryAuthorization(repository, signal, visibility),
  registryDestination: registryTestDestination,
  // Cheap LFS signs in through the bundled GitHub CLI's active account; the token never reaches the renderer.
  githubCredential: async signal => { try { return await captureActiveForgeCredential(await resolveGithubTool('gh'), { signal, env: githubToolEnvironment() }); } catch { return null; } },
  provisionCheapLfsRepository: createCheapLfsRepositoryProvisioner({ resolveTool: resolveGithubTool, browser: githubRepositoryBrowser }) });
// Sharing one file through Docker Hub. The plaintext is read from the mounted drive, the same path Open uses,
// and is never written to a temporary file; a received file is written only where the user chooses.
const shareError = (code, message) => Object.assign(Error(message), { code });
const shareService = createShareService({
  docker: registryDocker,
  store: createShareListStore({ file: path.join(app.getPath('userData'), 'shared-files.bin'), protection: safeStorageProtection(safeStorage) }),
  testDestination: registryTestDestination,
  readSource: async entryId => {
    if (!helper || state.locked || state.lockVerified === false) throw shareError('LOCKED', 'Unlock the drive before sharing a file.');
    if (!state.mounted) throw shareError('NOT_MOUNTED', 'Mount the drive before sharing a file.');
    const entry = await helper.request('getFile', { entryId });
    if (!entry) throw shareError('NOT_FOUND', 'Select a current file.');
    const filename = mountedPath(entry.path), stat = await fs.stat(filename);
    if (!stat.isFile()) throw shareError('NOT_FOUND', 'Only files can be shared.');
    return { name: path.win32.basename(entry.path), size: stat.size, modified: stat.mtime.toISOString(), open: signal => createReadStream(filename, { signal, highWaterMark: 1024 * 1024 }) };
  },
  chooseSaveFile: async name => {
    const picked = await dialog.showSaveDialog(window, { title: 'Save the shared file · 儲存分享嘅檔案', defaultPath: path.join((await dataFolders.customSaveFolder()) || lastExportDirectory || app.getPath('downloads'), name) });
    if (picked.canceled || !picked.filePath) return null;
    const target = await safeDestination(picked.filePath, [state.storageDir, state.cacheDir]);
    lastExportDirectory = path.dirname(target); return target;
  },
  driveTarget: async name => {
    if (state.locked || !state.mounted) throw shareError('NOT_MOUNTED', 'Unlock and mount the drive to save into it.');
    return uniqueExportName(mountedPath(), name);
  },
});
// Self-hosted download links for shared files. The admin key and link addresses stay in protected storage.
const hostingService = createHostingService({
  store: createHostingStore({ file: path.join(app.getPath('userData'), 'file-hosting.bin'), protection: safeStorageProtection(safeStorage) }),
  shares: {
    entry: async id => (await shareService.list()).entries.find(item => item.id === id) ?? null,
    command: async id => (await shareService.command(id)).command,
    revoke: id => shareService.revoke(id)
  },
  exec: promisify(execFileCallback), spawn: spawnProcess,
  userDir: path.join(app.getPath('userData'), 'file-hosting'),
  interfaces: networkInterfaces
});
async function driveVaultId(sessionId) {
  const row = vaultSessions.rows.get(sessionId);
  const storageDir = row?.state?.storageDir || row?.preferences?.storageDir;
  const id = storageDir ? await readVaultId(storageDir) : null;
  if (!id) throw Object.assign(Error('This drive has no encrypted storage folder yet.'), { code: 'NO_STORAGE' });
  return id;
}
async function driveAppearanceRequest(method, params) {
  if (method === 'driveStorageSpace') {
    // Disk numbers for the drive's storage folder only; no path is returned.
    const row = vaultSessions.rows.get(params.sessionId);
    return driveStorageSpace(row?.state?.storageDir || row?.preferences?.storageDir);
  }
  if (method === 'openStorageFolder') {
    // Opens the drive's encrypted storage folder in Explorer. It only holds ciphertext, so nothing readable is exposed.
    const row = vaultSessions.rows.get(params.sessionId);
    const which = params.which ?? 'storage';
    const base = which === 'cache' ? row?.state?.cacheDir || row?.preferences?.cacheDir : row?.state?.storageDir || row?.preferences?.storageDir;
    if (!base) throw Object.assign(Error(which === 'cache' ? 'This drive has no encrypted cache folder yet.' : 'This drive has no encrypted storage folder yet.'), { code: 'NO_STORAGE' });
    // The parts are kept in their own folder inside the encrypted storage folder.
    const storageDir = which === 'parts' ? path.join(base, 'parts') : base;
    const stat = await fs.stat(storageDir).catch(() => null);
    if (!stat?.isDirectory()) throw Object.assign(Error(`The encrypted ${which} folder is not reachable. ${which === 'parts' ? 'It appears after the first file is saved, and it may be on a drive that is not connected.' : 'It may be on a drive that is not connected.'}`), { code: 'NO_STORAGE' });
    await openPath(storageDir);
    return { opened: true };
  }
  if (method === 'driveAppearanceList') {
    const out = {};
    for (const [sessionId] of vaultSessions.rows) { try { out[sessionId] = await driveAppearance.view(await driveVaultId(sessionId)); } catch { out[sessionId] = { icon: null, banner: null }; } }
    return out;
  }
  const vaultId = await driveVaultId(params.sessionId);
  if (method === 'driveAppearanceRemove') { await driveAppearance.remove(vaultId, params.kind); void autoBackup.noteChange(params.sessionId).catch(() => {}); return driveAppearance.view(vaultId); }
  const picked = await dialog.showOpenDialog(window, { title: params.kind === 'icon' ? 'Choose a drive icon · 揀磁碟圖示' : 'Choose a drive banner · 揀磁碟橫額', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] });
  if (picked.canceled || !picked.filePaths?.[0]) return { cancelled: true, ...(await driveAppearance.view(vaultId)) };
  const stat = await fs.stat(picked.filePaths[0]);
  if (stat.size > APPEARANCE_LIMITS[params.kind]) throw Object.assign(Error(params.kind === 'icon' ? 'The icon can be up to 512 KB.' : 'The banner can be up to 1 MB.'), { code: 'IMAGE_TOO_LARGE' });
  const bytes = new Uint8Array(await fs.readFile(picked.filePaths[0]));
  validateAppearanceImage(params.kind, bytes);
  await driveAppearance.set(vaultId, params.kind, bytes, { acknowledged: params.acknowledged === true });
  // The next backup publishes the change; mark the drive so it does not wait for the hourly check.
  void autoBackup.noteChange(params.sessionId).catch(() => {});
  return driveAppearance.view(vaultId);
}
/** A share link or --receive command from the command line is held here; only an id reaches the renderer. */
function handleIncomingShare(argv) {
  const text = receiveArgument(argv); if (!text) return false;
  const incomingId = shareService.acceptIncoming(text);
  if (window && !window.isDestroyed()) { showWindow(); window.webContents.send('feature:event', 'share', incomingId ? { type: 'receive', incomingId } : { type: 'receive-invalid' }); }
  return true;
}
const REGISTRY_METHODS = new Set(['registryStorageStatus', 'exportRegistryStorage', 'configureRegistryStorage', 'syncRegistryStorage', 'pauseRegistryStorage', 'resumeRegistryStorage', 'listRegistrySnapshots', 'restoreRegistrySnapshot', 'cancelRegistryStorage']);
const conflictRequest = createRegistryConflictRequests({
  nativeRequest: (method, params, id) => vaultSessions.request(method, params, id),
  confirm: options => uiDialog.showMessageBox(window, options),
  available: () => Boolean(helper) && state.locked === false && state.lockVerified !== false,
  exiting: () => quitPending || shuttingDown || updateInstallLease,
  busy: () => registrySync.pending, selectedSession: () => vaultSessions.selectedId, language: () => preferences.language,
});
let registryTimer;
async function runRegistryDue(background = false) {
  if (!helper || (verificationMode && !registryTestDestination) || testMode || shuttingDown || quitPending || updateInstallLease) return;
  if (background && (operation || registryBackupAll.pending || vaultSessions.switching || vaultSessions.foreground)) return;
  const handled = await registrySync.tick({ background });
  if (background && !handled && !quitPending && !shuttingDown && !updateInstallLease) await autoBackup.tick({ background: true });
}

// The installed task needs locked vault sessions only. Do not start a renderer, tray, login or unlock flow.
async function runClosedRegistryTask() {
  if (process.platform !== 'win32' || !app.isPackaged || sessionSettingsError) throw Error('Background backup requires the installed application and readable session settings.');
  const executable = path.join(process.resourcesPath, 'native/MaterialFileEncryptor.Host.exe');
  const client = new NativeClient(executable, { managedDataRoot: app.getPath('userData') });
  vaultSessions.client = client;
  helper = { request: (method, params) => vaultSessions.request(method, params), dispose: () => client.dispose() };
  client.on('exit', () => vaultSessions.failAll());
  try {
    await vaultSessions.run(() => vaultSessions.restore(preferences));
    for (const [id] of vaultSessions.rows) vaultSessions.accept(id, await vaultSessions.request('statusSummary', {}, id));
    if (!vaultSessions.safelyLocked) throw Error('The drive lock could not be verified.');
    await autoBackup.initialize();
    if (registrySync.background.error) throw Error(registrySync.background.error);
    await runRegistryDue(true);
    registrySync.close();
  } finally {
    helper.dispose();
  }
}
async function runAutoBackupDue() {
  if (!helper || verificationMode || testMode || shuttingDown || quitPending || updateInstallLease) return;
  // Status events are not pushed for every write, so each open drive's cached summary is read here. It is skipped
  // while a backup runs, because any native request briefly delays the backup's snapshot lease.
  if (!registrySync.pending) for (const [sessionId, row] of vaultSessions.rows) {
    if (row.state.locked !== false) { noteDriveStatus(sessionId, { locked: true }); continue; }
    try { noteDriveStatus(sessionId, await vaultSessions.request('statusSummary', {}, sessionId)); } catch { /* the next check reads it again */ }
  }
  await autoBackup.tick();
}
/**
 * Backs up drives with pending changes before closing. After a short grace period a small "Finishing backup…" prompt
 * with Quit now appears; it closes itself when the backup finishes, and the whole wait is bounded.
 */
async function flushAutoBackup() {
  if (!helper || verificationMode || testMode || updateInstallLease || registrySync.pending) return;
  const deadline = Date.now() + 120000;
  await finishBackupBeforeQuit({
    flush: () => autoBackup.flush(deadline),
    ask: options => { showWindow(); return uiDialog.showMessageBox(window, options); },
    stop: async () => {
      if (registrySync.pending && registrySync.activeSessionId) await registrySync.cancel(registrySync.activeSessionId).catch(() => {});
      for (let waited = 0; registrySync.pending && waited < 15000; waited += 200) await new Promise(resolve => setTimeout(resolve, 200));
    },
  });
}
const inside = (parent, child) => { const rel = path.relative(parent, child); return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)); };
const nativeState = value => ({ ...value, driver: { ...value.driver, checking: false } });
const snapshot = () => ({
  ...state,
  sessionId: vaultSessions.selectedId,
  sessions: vaultSessions.inventory(),
  storageDir: state.storageDir || preferences.storageDir,
  cacheDir: state.cacheDir || preferences.cacheDir || path.join(app.getPath('userData'), 'EncryptedCache'),
  driveLetter: state.locked ? preferences.driveLetter : state.driveLetter,
  driveName: state.locked ? preferences.driveName : state.driveName,
  transport: state.locked ? { ...state.transport, mode: preferences.transport, remoteRepository: preferences.remoteRepository } : state.transport,
  sync: { ...state.sync, error: sessionSettingsError || state.sync?.error },
  operation,
  modelStartupReadiness:features?.modelStartupReadiness()||{...MODEL_STARTUP_NOT_STARTED},
  build: buildMetadata,
  browserDownloadHandoff: browserHandoff?.status() || { available: false, configured: false, reason: 'NOT_INITIALIZED', installation: 'not-performed' },
  startupRegistration: cachedStartupRegistration,
  defaults: { cacheDir: preferences.cacheDir || path.join(app.getPath('userData'), 'EncryptedCache'), driveLetter: preferences.driveLetter, driveName: preferences.driveName },
  preferences: { ...preferences, startup: vaultSessions.rows.get('main').preferences.startup },
});
function publish() { vaultSessions.remember(state, preferences); if(state.locked||state.lockVerified===false)browserHandoff?.revoke('lock');updateTray(); if (window && !window.isDestroyed()) window.webContents.send('vault:state', snapshot()); }
async function closeBrowserHandoff(){const receipt=await browserHandoff?.close();if(receipt&&receipt.verified!==true)throw new Error('Native browser handoff exit is unverified. Resolve pending pairing approval and retry Quit.');return receipt;}
async function handleStartupFailure(){
  try{await closeBrowserHandoff();app.exit(1);return{exited:true};}
  catch{
    state={...state,recoveryRequired:true,sync:{...state.sync,error:'Startup failed and native browser handoff exit is unverified. The application remains running. Resolve pending pairing approval, then retry shutdown.'}};
    if(window&&!window.isDestroyed()){
      try{
        showWindow();publish();
        const answer=await uiDialog.showMessageBox(window,{type:'error',buttons:['Keep running · 保持運行','Retry shutdown · 重試關閉'],defaultId:0,cancelId:0,title:'Startup shutdown is unverified · 啟動失敗後關閉未核實',message:'The owned native browser process has not confirmed safe exit. · 自行管理嘅瀏覽器原生程序未確認安全離開。',detail:'The desktop remains running. Resolve any pending pairing approval and choose Retry shutdown to check the same process and stream evidence again. No unrelated process will be terminated.\n桌面程式會保持運行。請先處理未完成配對同意，再選擇重試關閉，重新核對同一程序同串流證據。唔會終止無關程序。'});
        if(answer.response===1)return handleStartupFailure();
      }catch{console.error('Startup recovery surface is unavailable; the application remains running with unverified native shutdown.');}
    }else console.error('Startup shutdown is unverified; the application remains running for recovery.');
    return{exited:false,reason:'NATIVE_HANDOFF_EXIT_UNVERIFIED'};
  }
}
async function savePreferences() {
  vaultSessions.remember(state, preferences);
  // Credentials never enter preferences. Additional sessions are deliberately
  // reopened explicitly after restart, rather than silently mounting more drives.
  const primary = vaultSessions.rows.get('main').preferences;
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  await fs.writeFile(configPath(), JSON.stringify(primary), { mode: 0o600 });
  await sessionSettings.save(vaultSessions.savedSessions());
  dataFolders.noteSettled('profile', 'preferences saved');
}
async function backend(method, params = {}) {
  if (!helper) throw new Error('The mounted drive is available on Windows.');
  const result = await helper.request(method, params);
  if (result && typeof result.locked === 'boolean') state = nativeState(result);
  else state = nativeState(await helper.request('statusSummary'));
  if(state.locked)localAdapter?.revoke();
  void features?.checkpoint('Drive state changed.',null);
  publish(); return snapshot();
}
async function perform(label, task) {
  if (operation) throw new Error('Wait for the current drive operation to finish.');
  operation = label; publish();
  try { return await task(); } finally { operation = null; publish(); }
}
let lastExportDirectory = null;
/** A name inside a chosen export folder that never replaces an existing file. */
async function uniqueExportName(folder, name) {
  const extension = path.extname(name), stem = name.slice(0, name.length - extension.length);
  for (let index = 0; index < 1000; index += 1) {
    const candidate = path.join(folder, index ? `${stem} (${index + 1})${extension}` : name);
    try { await fs.lstat(candidate); } catch (error) { if (error.code === 'ENOENT') return candidate; throw error; }
  }
  throw new Error('Too many files share this name in the export folder.');
}
async function safeDestination(filename, forbidden) {
  forbidden = [...forbidden, ...[...vaultSessions.rows.values()].flatMap(row => [row.state.storageDir, row.state.cacheDir, row.preferences.storageDir, row.preferences.cacheDir, row.state.mounted && /^[D-Z]:$/.test(row.state.driveLetter || '') ? row.state.driveLetter + '\\' : null])];
  const parent = await fs.realpath(path.dirname(filename));
  const resolved = path.join(parent, path.basename(filename));
  for (const root of forbidden.filter(Boolean)) {
    let real = path.resolve(root); try { real = await fs.realpath(root); } catch { /* Folder may not exist yet. */ }
    if (inside(real, resolved)) throw new Error('Choose a location outside encrypted storage, cache, and the mounted drive.');
  }
  try { if ((await fs.lstat(resolved)).isSymbolicLink()) throw new Error('Symbolic link destinations are not supported.'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  return resolved;
}
function mountedPath(relative = '') {
  if (!state.mounted || !/^[A-Z]:?$/i.test(state.driveLetter || '')) throw new Error('Mount the drive first.');
  return path.win32.join(state.driveLetter.replace(/:$/, '') + ':\\', relative);
}
async function openPath(filename) { const error = await shell.openPath(filename); if (error) throw new Error(error); }
async function forceLockDrive(language = 'en') {
  const text = (en, yue) => language === 'yue' ? yue : language === 'bilingual' ? `${en} · ${yue}` : en;
  const title = text('Force Lock', '強制鎖定');
  const answer = await uiDialog.showMessageBox(window, {
    type: 'warning', buttons: [text('Keep running', '繼續運行'), title], defaultId: 0, cancelId: 0, title,
    message: text('Lock this drive now?', '而家鎖定呢個磁碟？'),
    detail: text('Force lock cancels active transfers and synchronization, closes the files and folders that other programs still have open on this drive, and then locks it. Save your work in those programs first, because they lose access to the drive. Everything already saved stays safe in the encrypted journal. Other programs may keep plaintext they already read.', '強制鎖定會取消進行緊嘅傳輸同同步，關閉其他程式仍然開住嘅檔案同資料夾，然後鎖定磁碟。請先喺嗰啲程式儲存你嘅工作，否則佢哋會失去磁碟存取。已經儲存嘅內容會安全留喺加密日誌入面。其他程式可能仍保留之前讀取過嘅明文。'),
  });
  if (answer.response !== 1) return {cancelled: true};
  browserHandoff?.revoke('lock');
  const result = await helper.request('forceLock');
  if (result.locked) { state = nativeState(await helper.request('statusSummary')); publish(); }
  else if (result.busy) {
    // Force lock has already cancelled what it can and waited; this is what is left.
    if (result.code === 'operations-active') throw new Error(text('Force Lock waited, but a command on the drive did not finish in time. The drive is still mounted. Wait a moment and try again.', '強制鎖定已等候，但磁碟上嘅指令未能及時完成。磁碟仍然掛載，請稍等一陣再試。'));
    if (result.code === 'crypto-active') throw new Error(text('Force Lock waited, but the drive was still busy encrypting or decrypting data. The drive is still mounted. Wait a moment and try again.', '強制鎖定已等候，但磁碟仍然忙緊加密或解密資料。磁碟仍然掛載，請稍等一陣再試。'));
    if (result.code === 'filesystem-handles-active') throw new Error(text('Force Lock could not close all open files because the drive was still reading or writing. The drive is still mounted. Try again.', '強制鎖定未能關閉所有開啟嘅檔案，因為磁碟仍然讀寫緊資料。磁碟仍然掛載，請再試一次。'));
    throw new Error(text('Force Lock could not finish while the drive was busy. The drive is still mounted. Try again.', '磁碟忙緊，強制鎖定未能完成。磁碟仍然掛載，請再試一次。'));
  }
  else throw new Error(text('Force Lock did not confirm that the drive was detached and locked.', '強制鎖定未能確認磁碟已卸載及鎖定。'));
  return result;
}
async function request(method, params, context, expectedSessionId) {
  if (vaultSessions.stale && helper && !['windowControl'].includes(method)) {
    try { if (await vaultSessions.reattach(nativeState)) { ({ state, preferences } = vaultSessions.selected); publish(); } } catch { /* the next request retries */ }
  }
  // Closing the window is not drive work. Counting this request as foreground would make every idle close look busy.
  // Real restore, session switching, and foreground work remain visible to the window-close handler.
  if (method === 'windowControl' && params?.action === 'close') {
    params = validateRequest(method, params);
    if (expectedSessionId !== undefined && expectedSessionId !== vaultSessions.selectedId)
      throw new Error('The selected vault changed. Review it and try again.');
    return dispatchRequest(method, params, context);
  }
  if (method === 'createVault' && state.locked === false) {
    params = validateRequest(method, params);
    if (expectedSessionId !== undefined && expectedSessionId !== vaultSessions.selectedId)
      throw new Error('The selected vault changed. Review it and try again.');
    if (!state.storageDir || path.resolve(params.storageDir).toLowerCase() !== path.resolve(state.storageDir).toLowerCase()) {
      if (params.autoUnlock) throw new Error('Automatic startup unlock is available only for the primary vault.');
      if (splitStorage.pending) throw new Error('Wait for split storage to finish moving encrypted parts before unlocking the drive.');
      if (registrySync.pending) await registrySync.yieldForDrive();
      const added = await request('addSession', {}, context, expectedSessionId);
      return vaultSessions.run(() => dispatchRequest(method, params, context), added.sessionId);
    }
  }
  if (['addSession', 'selectSession', 'removeSession'].includes(method)) {
    params = validateRequest(method, params);
    if (expectedSessionId !== undefined && expectedSessionId !== vaultSessions.selectedId)
      throw new Error('The selected vault changed. Review it and try again.');
    return vaultSessions.change(async () => {
      if (!helper || quitPending || shuttingDown || updateInstallLease || operation || (method !== 'selectSession' && registrySync.pending) || browserHandoff?.pending || await features?.pending())
        throw new Error('Finish the current action before changing vault sessions.');
      vaultSessions.remember(state, preferences);
      await browserHandoff?.revoke('vault-selection');
      localAdapter?.revoke(); pairingCodes.clear();
      if (method === 'addSession') await vaultSessions.add(preferences);
      else if (method === 'selectSession') vaultSessions.select(params.sessionId);
      else { await vaultImages.discard(params.sessionId); await vaultSessions.remove(params.sessionId); }
      ({ state, preferences } = vaultSessions.selected);
      selectedImports.clear(); selectedExports.clear(); selectedExportFolders.clear();
      try { if (method !== 'selectSession') await savePreferences(); }
      finally { publish(); }
      return snapshot();
    });
  }
  return vaultSessions.run(() => dispatchRequest(method, params, context), expectedSessionId);
}
async function dispatchRequest(method, params, context) {
  params = validateRequest(method, params);
  if (method === 'featureRequest') return featureRequest(params.feature,params.action,params.payload,context);
  if (updateInstallLease && !['getState','buildMetadata','operations','windowControl'].includes(method)) throw new Error('The application is preparing an update. Wait for it to finish.');
  if (REGISTRY_CONFLICT_METHODS.has(method)) {
    const id = vaultSessions.selectedId;
    if (method === 'listRegistryConflicts') return conflictRequest(method, params, id);
    return perform(method, async () => {
      const result = await conflictRequest(method, params, id);
      if (result?.resolved === true) { state = nativeState(await vaultSessions.request('statusSummary', {}, id)); publish(); }
      return result;
    });
  }
  if (['backupAllPlan', 'backupAllStart', 'backupAllStatus', 'backupAllCancel'].includes(method)) {
    if (verificationMode || testMode) throw Error('Automatic backup is not available in verification runs.');
    if (!helper) throw Error('Registry synchronization requires the native vault helper.');
    if (method === 'backupAllStatus') return registryBackupAll.status();
    if (method === 'backupAllCancel') return registryBackupAll.cancel();
    if (quitPending || shuttingDown || updateInstallLease) throw Error('The application is preparing to close.');
    if (method === 'backupAllPlan') return registryBackupAll.plan();
    return registryBackupAll.start(params);
  }
  if (['registryLoginStatus', 'recheckRegistryLogin', 'startRegistryLogin', 'cancelRegistryLogin', 'openRegistryLoginPage'].includes(method)) {
    // The verification endpoint only replaces the image transport; account actions still target the real provider.
    if (verificationMode || testMode) throw Error('Docker Hub sign-in is not available in verification runs.');
    if (method === 'registryLoginStatus') return registryLogin.status();
    if (method === 'recheckRegistryLogin') return registryLogin.recheck();
    if (method === 'cancelRegistryLogin') return registryLogin.cancel();
    if (quitPending || shuttingDown || updateInstallLease) throw Error('The application is preparing to close.');
    if (method === 'startRegistryLogin') return registryLogin.start();
    return registryLogin.openPage();
  }
  if (APPEARANCE_METHODS.has(method)) return driveAppearanceRequest(method, params);
  if (HOSTING_METHODS.has(method)) {
    if (verificationMode || testMode) throw Error('File hosting is not available in verification runs.');
    if (!['hostingStatus', 'hostingCancel', 'hostingInstances', 'hostingLinkUrl'].includes(method) && (quitPending || shuttingDown || updateInstallLease)) throw Error('The application is preparing to close.');
    return dispatchHosting(hostingService, method, params);
  }
  if (SHARE_METHODS.has(method)) {
    if (verificationMode || testMode) throw Error('Sharing is not available in verification runs.');
    if (!['shareStatus', 'shareCancel', 'shareList', 'shareReceiveDiscard'].includes(method) && (quitPending || shuttingDown || updateInstallLease)) throw Error('The application is preparing to close.');
    return dispatchShare(shareService, method, params);
  }
  if (HUB_DRIVE_METHODS.has(method)) {
    // The drive catalog and restore service use the real provider, not registryTestDestination.
    if (verificationMode || testMode) throw Error('Docker Hub drives are not available in verification runs.');
    if (!helper) throw Error('Docker Hub drives require the native vault helper.');
    if (!['hubCatalogStatus', 'hubCatalogCancel', 'hubRestoreStatus', 'hubRestoreCancel', 'hubShowFolder'].includes(method) && (quitPending || shuttingDown || updateInstallLease)) throw Error('The application is preparing to close.');
    return hubDrive(method, params);
  }
  if (REGISTRY_METHODS.has(method)) {
    if (!helper || (verificationMode || testMode) && !registryTestDestination) throw Error('Registry synchronization requires the native vault helper.');
    const id = vaultSessions.selectedId;
    if (method === 'registryStorageStatus') return registrySync.status(id);
    if (method === 'pauseRegistryStorage') return autoBackup.pause(id);
    if (method === 'cancelRegistryStorage') return registrySync.cancel(id);
    if (quitPending || shuttingDown || updateInstallLease) throw Error('The application is preparing to close.');
    if (method === 'exportRegistryStorage') {
      return exportRegistryStorage(params, {
        selectedId: id, language: preferences.language,
        choose: async options => dialog.showSaveDialog(window, {
          ...options, defaultPath: path.join(await dataFolders.saveFolder(), options.defaultPath),
        }),
        destination: filename => safeDestination(filename, [app.getPath('userData')]),
        status: async sessionId => {
          const target = vaultSessions.rows.get(sessionId);
          if (quitPending || shuttingDown || updateInstallLease || vaultSessions.selectedId !== id ||
              !target || (target.preferences.transport || 'folder') !== 'folder')
            throw Error('The selected vault is no longer available.');
          return registrySync.status(sessionId);
        },
      });
    }
    if (method === 'configureRegistryStorage') return registrySync.configure(id, params);
    if (method === 'syncRegistryStorage') return registrySync.sync(id);
    if (method === 'resumeRegistryStorage') return autoBackup.resume(id);
    if (method === 'listRegistrySnapshots') return registrySync.list(id);
    if (method === 'restoreRegistrySnapshot') return registrySync.restore(id, params.digest);
  }
  if (AUTO_BACKUP_METHODS.has(method)) {
    if (verificationMode || testMode) throw Error('Automatic backup is not available in verification runs.');
    if (!helper) throw Error('Automatic backup requires the native vault helper.');
    if (method !== 'autoBackupStatus' && (quitPending || shuttingDown || updateInstallLease)) throw Error('The application is preparing to close.');
    return dispatchAutoBackup({ auto: autoBackup, sync: registrySync }, method, params);
  }
  if (DATA_FOLDER_METHODS.has(method)) {
    if (verificationMode || testMode) throw Error('Folder choices are not available in verification runs.');
    if (quitPending || shuttingDown || updateInstallLease) if (method !== 'dataFoldersStatus') throw Error('The application is preparing to close.');
    return dispatchDataFolders(dataFolders, method, params);
  }
  if (GITHUB_SIGN_IN_METHODS.has(method)) {
    if (verificationMode || testMode) throw Error('GitHub sign-in is not available in verification runs.');
    if (quitPending || shuttingDown || updateInstallLease) if (!['githubSignInStatus', 'githubSignInCancel'].includes(method)) throw Error('The application is preparing to close.');
    return dispatchGithubSignIn(githubSignIn, method);
  }
  if (GITHUB_REPOSITORY_BROWSER_METHODS.has(method)) {
    if (verificationMode || testMode) throw Error('GitHub repository browsing is not available in verification runs.');
    if (quitPending || shuttingDown || updateInstallLease) throw Error('The application is preparing to close.');
    return dispatchGithubRepositoryBrowser(githubRepositoryBrowser, method, params);
  }
  if (SPLIT_STORAGE_METHODS.has(method)) {
    if (!helper) throw Error('Split storage requires the Windows helper.');
    if (quitPending || shuttingDown || updateInstallLease) if (!['splitStorageStatus', 'cancelSplitStorage'].includes(method)) throw Error('The application is preparing to close.');
    return dispatchSplitStorage(splitStorage, method, params, vaultSessions.selectedId);
  }
  if (splitStorage.pending && ['createVault', 'unlockVault', 'upgradeVault', 'mount', 'setPreferences'].includes(method)) throw Error('Wait for split storage to finish moving encrypted parts before unlocking the drive.');
  // The drive always comes first: a running backup pauses at a safe point, releases its snapshot and resumes later.
  if (registrySync.pending && ['createVault', 'unlockVault', 'upgradeVault', 'lockVault', 'forceLock', 'unmount', 'mount', 'setPreferences'].includes(method)) await registrySync.yieldForDrive();
  if (VAULT_IMAGE_METHODS.has(method)) return imageRequest(method, params, vaultSessions.selectedId);
  if (method === 'getState') return snapshot();
  if (method === 'buildMetadata') return buildMetadata;
  if (method === 'browserPairing') { if(state.locked||state.lockVerified===false)throw Error('Unlock the drive before pairing the browser.');await localAdapter.start();return{address:localAdapter.address,...localAdapter.pairingCode()}; }
  if (method === 'quit') return quit(true);
  if (['listVersions', 'listVersionLabels', 'listDeleted', 'listFiles', 'listActivity', 'previewVersion', 'labelVersion', 'operations', 'cancelOperation', 'pauseOperation'].includes(method)) {
    if (!helper) throw new Error('Unlock a Windows vault to browse its history.');
    return helper.request(method, params);
  }
  if (method === 'resumeOperation') {
    if (!helper || state.locked) throw new Error('Unlock the drive before resuming a transfer.');
    if (quitPending || shuttingDown) throw new Error('The application is waiting to quit.');
    return helper.request(method, params);
  }
  if (['storageDiagnostics', 'startPacking', 'previewUnfinishedCopies', 'clearUnfinishedCopies', 'previewDuplicateCache', 'clearDuplicateCache', 'setFileHistory', 'repairInheritedHistory'].includes(method)) {
    if (!helper || state.locked) throw new Error('Unlock the drive before maintaining storage.');
    if (['startPacking', 'clearUnfinishedCopies', 'clearDuplicateCache', 'repairInheritedHistory'].includes(method) && (quitPending || shuttingDown)) throw new Error('The application is waiting to quit.');
    return helper.request(method, params);
  }
  if (method === 'forceLock') return forceLockDrive(params.language);
  if (method === 'exportText') {
    const picked=await dialog.showSaveDialog(window,exportDialogOptions(params,{lastDirectory:await dataFolders.customSaveFolder()?null:lastExportDirectory,documentsDirectory:await dataFolders.saveFolder()}));
    if(picked.canceled||!picked.filePath)return null;
    const target=await safeDestination(chosenExportPath(picked.filePath,params.name),[state.storageDir,state.cacheDir,state.mounted?mountedPath():null]);
    lastExportDirectory=path.dirname(target);
    await fs.writeFile(target,params.content,{encoding:'utf8',mode:0o600});dataFolders.noteSettled('save','file saved');return {saved:true};
  }
  if (method === 'exportVersion') {
    const customSave=await dataFolders.customSaveFolder();const picked=await dialog.showSaveDialog(window,{title:'Export saved version',...(customSave?{defaultPath:customSave}:{})});if(picked.canceled)return null;
    const destination=await safeDestination(picked.filePath,[state.storageDir,state.cacheDir,state.mounted?mountedPath():null]);
    if (quitPending) throw new Error('The application is waiting to quit.');
    return helper.request('startExport',{versionId:params.versionId,destination});
  }
  if (['saveVersion', 'restoreVersion', 'restoreDeleted', 'emptyRecycleBin'].includes(method)) return perform(method, () => backend(method, params));
  if (method === 'chooseFiles') { const picked = await dialog.showOpenDialog(window, { title: 'Import files into encrypted storage', properties: ['openFile', 'multiSelections'] }); if (picked.canceled) return []; for (const filename of picked.filePaths) selectedImports.add(filename); return picked.filePaths; }
  if (method === 'chooseExportFolder') { const picked = await dialog.showOpenDialog(window, { title: 'Export readable copies to a folder', properties: ['openDirectory', 'createDirectory'] }); if (picked.canceled || !picked.filePaths[0]) return null; selectedExportFolders.add(picked.filePaths[0]); return picked.filePaths[0]; }
  if (method === 'chooseExport') { const picked = await dialog.showSaveDialog(window, { title: 'Export a readable copy', defaultPath: path.win32.basename(params.name) }); if (picked.canceled) return null; selectedExports.add(picked.filePath); return picked.filePath; }
  if (method === 'importSelected' || method === 'startImport') { if (quitPending) throw new Error('The application is waiting to quit.'); if (params.paths.some(filename => !selectedImports.has(filename))) throw new Error('Choose files using the file picker.'); for (const filename of params.paths) selectedImports.delete(filename); return helper.request('startImport', { paths: params.paths }); }
   if (method === 'deleteFiles') {
     if (!helper || state.locked || !state.mounted) throw new Error('Mount and unlock the drive before deleting files.');
     if (quitPending || shuttingDown || updateInstallLease) throw new Error('The application is preparing to close.');
     return perform('deleteFiles', async () => {
       const result = await helper.request('deleteFiles', params);
       state = nativeState(await helper.request('statusSummary'));
       if (state.locked) localAdapter?.revoke();
       void features?.checkpoint('Drive state changed.', null);
       publish();
       return result;
     });
   }
   if (method === 'fileAction') { const entry = await helper.request('getFile',{entryId:params.id}); if (!entry) throw new Error('Select a current file.'); if (params.action === 'open') return openPath(mountedPath(entry.path)); if (params.action === 'delete') return perform('delete', async () => { await fs.rm(mountedPath(entry.path), { force: false, recursive: false }); return backend('statusSummary'); }); if (params.action === 'export') { const folderExport = !selectedExports.has(params.destination) && selectedExportFolders.has(path.dirname(params.destination || '')); if (!folderExport && !selectedExports.delete(params.destination)) throw new Error('Choose an export destination using the file picker.'); const wanted = folderExport ? await uniqueExportName(path.dirname(params.destination), path.basename(params.destination)) : params.destination; const target = await safeDestination(wanted, [state.storageDir, state.cacheDir, mountedPath()]); if (quitPending || shuttingDown) throw new Error('The application is waiting to quit.'); return helper.request('startExport', {path:entry.path,destination:target}); } return perform(params.action, () => backend(params.action, { path: entry.path })); }
  if (method === 'resplitAll') return perform('resplit', async () => { for (const file of await currentFileInventory()) await backend('resplit', { path: file.path, partSizeBytes: state.partSizeBytes }); return snapshot(); });
  if (method === 'windowControl') { if (params.action === 'minimize') window.minimize(); if (params.action === 'maximize') window.isMaximized() ? window.unmaximize() : window.maximize(); if (params.action === 'close') window.close(); return; }
  if (method === 'openExternal') return shell.openExternal(params.url);
  if (method === 'selectFolder') { const picked = await dialog.showOpenDialog(window, { title: params.kind === 'storage' ? 'Choose encrypted storage folder' : 'Choose encrypted cache folder', properties: ['openDirectory', 'createDirectory'] }); return picked.canceled ? null : picked.filePaths[0]; }
  if (method === 'selectKeyFile') { const picked = await dialog.showOpenDialog(window, { title: 'Choose your key file', properties: ['openFile'] }); return picked.canceled ? null : picked.filePaths[0]; }
  if (method === 'createKeyFile') {
    const picked = await dialog.showSaveDialog(window, { title: 'Save your new key file outside encrypted storage', defaultPath: 'MaterialDrive.key' });
    if (picked.canceled) return null;
    const target = await safeDestination(picked.filePath, [params.storageDir, params.cacheDir, state.storageDir, state.cacheDir]);
    const key = randomBytes(32); try { await fs.writeFile(target, key, { flag: 'wx', mode: 0o600 }); } finally { key.fill(0); } return target;
  }
  if (method === 'importVocabulary') { const picked = await dialog.showOpenDialog(window, { title: 'Import vocabulary JSON', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] }); if (picked.canceled) return null; const stat = await fs.stat(picked.filePaths[0]); if (stat.size > MAX_VOCABULARY_BYTES) throw new Error('Vocabulary JSON must be no larger than 256 KiB.'); return parseVocabulary(await fs.readFile(picked.filePaths[0], 'utf8')); }
  if (method === 'installDriver') {
    const root = app.isPackaged ? process.resourcesPath : path.resolve(directory, '../..');
    const manifest = JSON.parse(await fs.readFile(path.join(root, 'dependencies.json'), 'utf8'));
    const installer = path.join(root, app.isPackaged ? 'driver' : '.cache/driver', `winfsp-${manifest.winfsp.version}.msi`);
    if (createHash('sha256').update(await fs.readFile(installer)).digest('hex') !== manifest.winfsp.sha256) throw new Error('Driver installer integrity check failed. Reinstall the application.');
    await openPath(installer); return;
  }
  if (method === 'bandwidthStatus') return bandwidthStatus();
  if (method === 'setBandwidth') return saveBandwidthSettings({ uploadKbps: params.uploadKbps, downloadKbps: params.downloadKbps });
  if (method === 'setPreferences') {
    if (params.performanceMode !== undefined && helper) await backend('setPerformanceMode', { mode: params.performanceMode });
    if (params.autoUnlock !== undefined && params.autoUnlock !== preferences.autoUnlock) {
      if (vaultSessions.selectedId !== 'main') throw new Error('Automatic startup unlock is available only for the primary vault.');
      if (params.autoUnlock && state.locked) throw new Error('Unlock the drive before enabling automatic unlock.');
      await backend(params.autoUnlock ? 'setAutoUnlock' : 'forgetSavedCredential', params.autoUnlock ? { enabled: true } : { storageDir: preferences.storageDir, cacheDir: preferences.cacheDir });
    }
    if (params.historyRetentionDays !== undefined && !state.locked) await backend('setHistoryRetention', { days: params.historyRetentionDays });
    if (params.startup !== undefined) vaultSessions.rows.get('main').preferences.startup = params.startup;
    Object.assign(preferences, params); await savePreferences();
    applyStartup(vaultSessions.rows.get('main').preferences.startup);
    cachedStartupRegistration = startupRegistration();
    publish(); return snapshot();
  }
  if (method === 'openExplorer') return openPath(mountedPath());
  if (method === 'openFile') return openPath(mountedPath(params.path));
  if (method === 'exportFile') {
    const picked = await dialog.showSaveDialog(window, { title: 'Export a readable copy', defaultPath: path.win32.basename(params.path) }); if (picked.canceled) return null;
    const target = await safeDestination(picked.filePath, [state.storageDir, state.cacheDir, mountedPath()]);
    if (quitPending || shuttingDown) throw new Error('The application is waiting to quit.');
    return helper.request('startExport',{path:params.path,destination:target});
  }
  if (method === 'importFiles') { const picked = await dialog.showOpenDialog(window, { title: 'Import files into encrypted storage', properties: ['openFile', 'multiSelections'] }); if (picked.canceled) return snapshot(); return helper.request('startImport', { paths: picked.filePaths }); }
  if (method === 'createVault' || method === 'unlockVault' || method === 'upgradeVault') {
    if (params.autoUnlock && vaultSessions.selectedId !== 'main') throw new Error('Automatic startup unlock is available only for the primary vault.');
    return perform(method === 'upgradeVault' ? 'upgrading' : 'mounting', async () => {
      await vaultImages.discard(vaultSessions.selectedId);
      if (params.keyFilePath) await safeDestination(params.keyFilePath, [params.storageDir, params.cacheDir]);
      // A drive that is already unlocked here (an earlier attempt stopped at the drive letter) only needs mounting.
      const sameFolder = value => typeof value === 'string' && path.resolve(value).toLowerCase() === path.resolve(params.storageDir).toLowerCase();
      const alreadyOpen = method === 'unlockVault' && state.locked === false && sameFolder(state.storageDir);
      if (!alreadyOpen) await backend(method === 'upgradeVault' ? 'copyUpgrade' : method === 'createVault' ? 'create' : 'unlock', params);
      preferences = { ...preferences, storageDir: params.storageDir, cacheDir: params.cacheDir, driveLetter: params.driveLetter, driveName: params.driveName ?? preferences.driveName ?? DEFAULT_DRIVE_NAME, autoUnlock: Boolean(params.autoUnlock), transport: params.transport || 'folder', remoteRepository: params.remoteRepository };
      // The password is accepted at this point. Remembering the folders and tuning the drive are retried on later
      // unlocks, so a problem there never stops a correct password from opening the drive.
      for (const step of [() => savePreferences(), () => backend('setPerformanceMode', { mode: preferences.performanceMode || 'responsive' }), () => backend('setHistoryRetention', { days: preferences.historyRetentionDays })])
        try { await step(); } catch (error) { console.warn('A setting was not applied after unlock.', error?.message); }
      const response = await backend('mount', { driveLetter: params.driveLetter, driveName: preferences.driveName });
      void ensureStandardPartSize();
      return { ...response, preferences: { ...preferences } };
    });
  }
  const commands = { mount: 'mount', unmount: 'unmount', lockVault: 'lock', keepOffline: 'keepOffline', releaseOffline: 'releaseOffline', setPartSize: 'setPartSize', resplit: 'resplit', sync: 'sync' };
  if(['lockVault','unmount'].includes(method))browserHandoff?.revoke('lock');
  return perform(['lockVault', 'unmount'].includes(method) ? 'unmounting' : method === 'mount' ? 'mounting' : method, () => backend(commands[method], params));
}
// Drives made with small parts (older drives were made with 1 MiB) are moved to the standard 80 MiB part size and
// repacked in the background after unlock. Packing keeps the original parts until the new ones are written, so an
// interrupted pass leaves the drive readable and the next unlock resumes it.
async function ensureStandardPartSize() {
  try {
    if (!helper) return;
    const info = await helper.request('storageDiagnostics', {});
    const current = Number(info?.targetPartSizeBytes);
    if (!Number.isFinite(current) || current >= BACKUP_PART_SIZE_BYTES) return;
    await helper.request('startPacking', { partSizeBytes: BACKUP_PART_SIZE_BYTES, automatic: true });
  } catch { /* Repacking is retried on the next unlock and before every backup. */ }
}
async function currentFileInventory() {
  const files=[];let cursor=0,revision;
  do {
    const page=await helper.request('listFiles',{cursor,limit:1000,...(revision===undefined?{}:{revision})});
    if(page.resetRequired || (revision!==undefined&&page.revision!==revision))throw new Error('The file list changed. Retry the operation.');
    revision=page.revision;files.push(...page.items);
    if(page.nextCursor===null)return files;
    if(!Number.isSafeInteger(page.nextCursor)||page.nextCursor<=cursor)throw new Error('The file list could not be read completely.');
    cursor=page.nextCursor;
  } while(true);
}
function showWindow() { window.show(); window.focus(); }
async function handleExplorerCopy(argumentsList){
 let source;try{source=explorerCopyPath(argumentsList);}catch{return;}if(!source)return;showWindow();
 if(quitPending)return;
 if(state.locked){await uiDialog.showMessageBox(window,{type:'info',title:'Unlock the encrypted drive',message:'Unlock the drive, then choose Copy to encrypted drive again.'});return;}
 try{if(!(await fs.stat(source)).isFile())throw Error('Choose a regular file.');const result=await uiDialog.showMessageBox(window,{type:'question',buttons:['Cancel','Copy file'],defaultId:0,cancelId:0,title:'Copy to encrypted drive',message:'Import the selected file into encrypted storage?',detail:'The copy uses encrypted staging. Cancel from the workspace or tray to discard the unfinished file.'});if(result.response===1&&!quitPending&&!shuttingDown)await helper.request('startImport',{paths:[source]});}catch(error){await uiDialog.showMessageBox(window,{type:'error',title:'File could not be imported',message:error.message});}
}
const activeTransfers = () => [...vaultSessions.rows].flatMap(([sessionId, row]) => (row.state.operations || []).filter(item => ['queued','running','cancelling','pausing'].includes(item.state)).map(item => ({ ...item, sessionId })));
async function lockAllVaults() {
  vaultSessions.remember(state, preferences);
  try { await vaultSessions.each('lock'); }
  finally { state = vaultSessions.selected.state; publish(); }
  if (!vaultSessions.safelyLocked) throw new Error('One or more vaults could not lock. Close their open files and retry.');
}
async function hasActiveWork() {
  if (restartPreparation.started) return false;
  const active=await vaultSessions.operations();
  return Boolean(operation || registryLogin.pending || registryBackupAll.pending || shareService.pending || hostingService.pending || (registrySync.pending && !registrySync.personPaused) || splitStorage.pending || vaultImages.pending || browserHandoff?.pending || await features?.pending() || active.some(item=>['queued','running','cancelling','pausing'].includes(item.state)));
}
const updateProgress=createUpdateProgress();
// Update coming soon: read-only progress of a build that is not published yet. It only reads the public build record
// and never installs anything. When the tracked build finishes, the ordinary update check runs so the offer appears.
async function comingUpdate() {
  if(verificationMode||testMode||!updates||process.platform!=='win32'||!app.isPackaged)return {state:'none'};
  const coming=await updateProgress.read({currentSourceCommit:buildMetadata.sourceCommit});
  if(coming.state==='published'){updateProgress.reset();void updates.check();}
  return coming;
}
async function updateStatus() {
  const snapshot=updates?.status()||{state:'unavailable',reason:'NOT_INITIALIZED'};
  const activeWork=await hasActiveWork();
  return {...snapshot,activeWork,desktopAvailable:process.platform==='win32'&&app.isPackaged,canInstall:snapshot.state==='ready'&&!activeWork&&!updateInstallLease};
}
// The one-time browser pairing code lives only here. Lock, exit and update preparation reach it through browserHandoff.revoke().
const pairingCodes=createPairingCodes();
function browserPairingRequest(action){
  if(action==='clear'){pairingCodes.clear();return{cleared:true};}
  if(action!=='issue')throw new Error('Unsupported pairing action.');
  if(state.locked||state.lockVerified===false||quitPending||shuttingDown||updateInstallLease){pairingCodes.clear();throw new Error('Unlock the drive before pairing a browser.');}
  if(browserHandoff?.status().available!==true)throw new Error('The browser receiver is not running on this desktop.');
  return pairingCodes.issue();
}
async function featureRequest(feature,action,payload,context) {
  if ((verificationMode || testMode) && (feature === 'dimsum' || (feature === 'surprise' && action === 'resolvePublishedDish')))
    throw Error('Online pictures are unavailable in verification runs.');
  if(feature==='browser-pairing')return browserPairingRequest(action);
  if(feature==='workflow')validateWorkflowAdmission(action,{locked:state.locked,lockVerified:state.lockVerified,quitPending,shuttingDown,updateInstallLease});
  if(feature!=='updates')return features.request(feature,action,payload,context);
  if(Object.keys(payload).some(key=>key!=='language') || (payload.language!==undefined&&!['en','yue','bilingual'].includes(payload.language)))throw new Error('Invalid update options.');
  if(payload.language)updateLanguage=payload.language;
  if(action==='status')return updateStatus();
  if(action==='coming')return comingUpdate();
  if(!updates)throw new Error('Updates are not available.');
  if(action==='check')await updates.check();
  else if(action==='download')await updates.download();
  else if(action==='install')await updates.installWhenSafe(window);
  else throw new Error('Unsupported update action.');
  return updateStatus();
}
async function acquireUpdateLease() {
  if(quitPending||shuttingDown||updateInstallLease)return null;
  updateInstallLease=true;quitPending=true;await browserHandoff?.revoke('update');features.beginExit();
  const release=()=>{updateInstallLease=false;if(!shuttingDown){quitPending=false;features.endExit();}};
  try {
    if(await hasActiveWork())throw new Error('Active work prevents update installation.');
    if(helper)await lockAllVaults();
    if(!vaultSessions.safelyLocked)throw new Error('The drive must confirm that it is locked before updating.');
    return release;
  } catch(error) {release();throw error;}
}
const restartPreparation=createRestartPreparation({
  verify:async()=>{if(!updateInstallLease||!vaultSessions.safelyLocked||await hasActiveWork())throw new Error('The application is not ready to restart safely.');},
  preflight:async()=>{verificationStartup?.restore();},
  closeServices:async()=>{githubSignIn.close();shareService.close();hostingService.close();await closeBrowserHandoff();await localAdapter?.close();await features?.close();await registryLogin.close();hubCatalog.cancel();registrySync.close();splitStorage.close();await vaultImages.close();},
  clearMarker:()=>fs.rm(sessionMarkerPath(),{force:true}),
  disposeHelper:async()=>{helper?.dispose();},
  prepared:()=>{shuttingDown=true;}
});
async function prepareUpdateRestart() { await restartPreparation.run(); }
// The tray card's look follows the main window: theme and interface language are read when the card opens, together
// with the window's own Sound effects, Sound volume and Help mode settings, which the card shows as live controls.
let trayAppearance = { theme: null, language: 'en', sound: null, volume: null, helpMode: null };
// Fixed scripts only: each reads or changes one Settings control in the main window through the same events Settings
// uses, so the window saves and announces the change itself. Nothing from the card page is ever placed in a script.
const TRAY_SETTINGS_READ = `(() => { const sound = document.getElementById('soundEffects-setting'), volume = document.getElementById('soundVolume-setting');
  return { sound: sound ? Boolean(sound.selected ?? sound.checked) : null, volume: volume && Number.isFinite(Number(volume.value)) ? Number(volume.value) : null, helpMode: document.documentElement.dataset.helpMode === 'on' }; })()`;
const traySettingScript = (id, value) => {
  if (id === 'sound') return `(() => { const el = document.getElementById('soundEffects-setting'); if (!el) return false; el.selected = ${value ? 'true' : 'false'}; if ('checked' in el) el.checked = el.selected; el.dispatchEvent(new Event('change', { bubbles: true, composed: true })); return true; })()`;
  if (id === 'volume') return `(() => { const el = document.getElementById('soundVolume-setting'); if (!el) return false; el.value = ${Math.max(0, Math.min(100, Math.round(Number(value) || 0)))}; el.dispatchEvent(new Event('input', { bubbles: true, composed: true })); el.dispatchEvent(new Event('change', { bubbles: true, composed: true })); return true; })()`;
  if (id === 'help') return `(() => { const el = document.getElementById('help-mode-toggle'); if (!el) return false; if ((document.documentElement.dataset.helpMode === 'on') !== ${value ? 'true' : 'false'}) el.click(); return true; })()`;
  if (id === 'backup') return `(() => { const el = document.getElementById('backup-now-button'); if (!el || el.disabled || el.hidden) return false; el.click(); return true; })()`;
  return null;
};
async function runTraySetting(id, value) {
  const script = traySettingScript(id, value);
  if (!script || !window || window.isDestroyed()) throw new Error('The main window is not available.');
  const done = await window.webContents.executeJavaScript(script, true);
  if (!done) throw new Error('That setting is not available yet.');
  if (id === 'sound') trayAppearance.sound = Boolean(value);
  if (id === 'volume') trayAppearance.volume = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  if (id === 'help') trayAppearance.helpMode = Boolean(value);
}
function trayItems() {
  const active = activeTransfers();
  const unlocked = Boolean(state && state.locked === false);
  const letter = state?.mounted ? state.driveLetter : null;
  const startup = Boolean(vaultSessions.rows.get('main')?.preferences.startup);
  return { active, unlocked, letter, startup };
}
function trayView() {
  const { active, unlocked, letter, startup } = trayItems();
  return {
    title: 'Material File Encryptor', unlocked, theme: trayAppearance.theme, language: trayAppearance.language,
    status: unlocked ? (letter ? `Unlocked · ${letter}` : 'Unlocked') : 'Locked · nothing mounted',
    progress: active.map(item => ({ label: `${item.state}: ${item.completedFiles}/${item.totalFiles} files`, value: item.totalFiles ? item.completedFiles / item.totalFiles : null })),
    toggles: [
      { id: 'startup', label: 'Start with Windows', icon: 'startup', info: 'Opens the app in the tray when you sign in to Windows. Drives stay locked until you unlock them.', on: startup, enabled: app.isPackaged && process.platform === 'win32' },
      { id: 'sound', label: 'Sound effects', icon: 'volume', info: 'Plays short sounds for lock, unlock and backup. Quiet hours still apply.', on: trayAppearance.sound === true, enabled: trayAppearance.sound !== null },
      { id: 'help', label: 'Help mode', icon: 'help', info: 'Shows a short explanation when you point at or focus a control in the app.', on: trayAppearance.helpMode === true, enabled: trayAppearance.helpMode !== null }
    ],
    sliders: trayAppearance.volume === null ? [] : [{ id: 'volume', label: 'Sound volume', icon: 'volume', info: 'Volume for the app’s own sounds only.', value: trayAppearance.volume, min: 0, max: 100, step: 5 }],
    actions: [
      { id: 'open', label: 'Open Material File Encryptor', icon: 'open', section: 0 },
      { id: 'explorer', label: 'Open drive in File Explorer', icon: 'explorer', detail: letter || '', enabled: Boolean(unlocked && letter), section: 0 },
      ...(active.length ? [{ id: 'cancel-transfers', label: 'Cancel unfinished transfers', icon: 'cancel', section: 1 }] : []),
      { id: 'lock', label: 'Lock selected drive', icon: 'lock', enabled: unlocked, section: 1 },
      { id: 'lock-all', label: 'Lock all drives', icon: 'lock', section: 1 },
      { id: 'backup', label: 'Back up now', icon: 'backup', enabled: unlocked, section: 1 },
      { id: 'quit', label: 'Quit', icon: 'quit', detail: 'Ctrl+Q', section: 2 }
    ],
    footer: autoBackup.pendingChanges().length ? { icon: 'schedule', text: 'Changes are waiting to be backed up' } : { icon: 'cloud_done', text: 'Every change is backed up' }
  };
}
async function runTrayAction(id) {
  const { active, startup } = trayItems();
  if (id === 'open') return showWindow();
  if (id === 'explorer') return request('openExplorer', {}).catch(() => showWindow());
  if (id === 'cancel-transfers') return Promise.all(active.map(item => vaultSessions.request('cancelOperation', { operationId: item.operationId }, item.sessionId))).catch(() => showWindow());
  if (id === 'lock') return request('lockVault', {}).catch(() => showWindow());
  if (id === 'lock-all') return vaultSessions.run(() => perform('unmounting', lockAllVaults)).catch(() => showWindow());
  if (id === 'startup') return request('setPreferences', { startup: !startup }).catch(() => showWindow());
  if (id === 'sound') return runTraySetting('sound', !trayAppearance.sound).catch(() => showWindow());
  if (id === 'help') return runTraySetting('help', !trayAppearance.helpMode).catch(() => showWindow());
  // Back up now runs the window's own Back up now, which shows the backup and its progress there.
  if (id === 'backup') { showWindow(); return runTraySetting('backup').catch(() => {}); }
  if (id === 'quit') return void quit();
}
let trayCard = null;
function nativeTrayMenu() {
  const { active } = trayItems();
  return Menu.buildFromTemplate([
    {label:'Reopen Material File Encryptor',click:showWindow},
    ...active.map(item=>({label:`${item.state}: ${item.completedFiles}/${item.totalFiles} files`,enabled:false})),
    ...(active.length?[{label:'Cancel unfinished transfers',click:()=>void runTrayAction('cancel-transfers')}]:[]),
    {label:'Lock selected drive',click:()=>void runTrayAction('lock')},
    {label:'Lock all drives',click:()=>void runTrayAction('lock-all')},
    {type:'separator'},{label:'Quit',click:()=>void quit()}
  ]);
}
async function openTrayCard() {
  if (!tray) return;
  const read = script => window && !window.isDestroyed() ? Promise.race([window.webContents.executeJavaScript(script, true).catch(() => null), new Promise(resolve => setTimeout(() => resolve(null), 500))]) : null;
  const [theme, language, settings] = await Promise.all([read('document.documentElement.dataset.theme || ""'), read('document.documentElement.getAttribute("data-control-language") || ""'), read(TRAY_SETTINGS_READ)]);
  trayAppearance = { theme: theme === 'dark' || theme === 'light' ? theme : null, language: language || 'en',
    sound: typeof settings?.sound === 'boolean' ? settings.sound : null, volume: Number.isFinite(settings?.volume) ? settings.volume : null, helpMode: typeof settings?.helpMode === 'boolean' ? settings.helpMode : null };
  trayCard ??= createTrayCard({ BrowserWindow: DesktopBrowserWindow, ipcMain, screen, ...trayCardPaths(directory), getView: trayView, onAction: runTrayAction, onSet: (id, value) => runTraySetting(id, value), onError: error => console.error('Tray card fell back to the native menu:', error?.message) });
  const shown = await trayCard.toggle(tray.getBounds());
  if (shown === false) tray.popUpContextMenu(nativeTrayMenu());
}
function updateTray() {
  if (!tray) return;
  const active = activeTransfers();
  tray.setToolTip(active.length ? `Material File Encryptor: ${active.length} active transfer(s)` : 'Material File Encryptor');
  trayCard?.refresh();
}
async function quit(ownRequest = false) {
  if (hubDrive.pending) {
    showWindow();
    await uiDialog.showMessageBox(window, { type: 'info', title: 'Restore is still running · 還原仍在進行', message: 'Keep this window open until the restore finishes. You can cancel it from the restore progress screen. · 還原完成之前請保持視窗開啟。你可以喺還原進度畫面取消。' });
    return;
  }
  if (vaultSessions.switching || vaultSessions.foreground > (ownRequest ? 1 : 0)) {
    showWindow();
    await uiDialog.showMessageBox(window, { type: 'info', title: 'Finish the current action', message: 'Close pending file dialogs and let the current action finish before quitting.' });
    return;
  }
  if (updateInstallLease && updates?.status().state==='manual-restart-required') {
    try { await prepareUpdateRestart(); await updates.dispose({shutdown:true}); setImmediate(()=>app.quit()); }
    catch { showWindow(); await uiDialog.showMessageBox(window,{type:'error',title:'Exit is not complete',message:'Safe shutdown could not finish. Work remains blocked. Retry Quit after the storage or service problem is resolved.'}); }
    return;
  }
  if (quitPending || shuttingDown) return;
  quitPending=true;await browserHandoff?.revoke('exit');
  // Drives with changes that are not backed up yet get one bounded chance before the app closes.
  if (autoBackup.pendingChanges().length) { try { await flushAutoBackup(); } catch { /* closing continues; the backup runs at the next start */ } }
  try {
    let active=await vaultSessions.operations();
    if (operation || (registrySync.pending && !registrySync.personPaused) || await features.pending() || active.some(item=>['queued','running','cancelling','pausing'].includes(item.state))) {
      const transfers=(operation?1:0)+active.filter(item=>['queued','running','cancelling','pausing'].includes(item.state)).length;
      showWindow();
      const prompt=shutdownPrompt(describePending(await features.pendingDetail(),transfers));
      const answer=await uiDialog.showMessageBox(window,{type:'question',buttons:['Keep running','Finish then quit','Cancel unfinished work then quit'],defaultId:0,cancelId:0,title:prompt.title,message:'What should happen to unfinished work?',detail:prompt.detail});
      if(answer.response===0)return;
      features.beginExit();
      if(answer.response===2)await Promise.all(active.filter(item=>['queued','running','cancelling','pausing'].includes(item.state)).map(item=>vaultSessions.request('cancelOperation',{operationId:item.operationId},item.sessionId)));
      if(answer.response===2){await features.cancelAll();await registryBackupAll.cancel();if(registrySync.pending)await registrySync.cancel(registrySync.activeSessionId);}
      while(operation || registrySync.pending || await features.pending() || active.some(item=>['queued','running','cancelling','pausing'].includes(item.state))) { await new Promise(resolve=>setTimeout(resolve,200));active=await vaultSessions.operations(); }
    }
    features.beginExit();
    if (helper) await perform('unmounting', lockAllVaults);
    if (!vaultSessions.safelyLocked) throw new Error('All vaults must confirm that they are locked.');
    await closeBrowserHandoff();await updates?.dispose();await localAdapter?.close();await features?.close();await registryLogin.close();registrySync.close();shareService.close();hostingService.close();await vaultImages.close(); verificationStartup?.restore();await fs.rm(sessionMarkerPath(),{force:true});shuttingDown = true; helper?.dispose(); setImmediate(() => app.quit());
  } catch (error) { showWindow(); await uiDialog.showMessageBox(window, { type: 'error', title: 'Application is still running', message: error.message }); }
  finally {quitPending=false;if(!shuttingDown)features.endExit();}
}
// Squirrel lifecycle arguments were already handled, with a bounded exit, by the first import.
if (squirrelHandled || !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_event,args) => {if(args.includes('--registry-sync')){void runRegistryDue(true).catch(()=>{});return;}if(window){showWindow();if(handleIncomingShare(args))return;void vaultSessions.run(() => handleExplorerCopy(args)).catch(() => showWindow());}});
  app.whenReady().then(async () => {
    await fs.mkdir(app.getPath('userData'),{recursive:true});
    await loadBandwidthSettings(path.join(app.getPath('userData'), 'bandwidth.json'));
    const background = process.argv.includes('--registry-sync') && !verificationMode && !testMode;
    if (!background) await fs.writeFile(sessionMarkerPath(),JSON.stringify({schemaVersion:1,startedAt:new Date().toISOString()}),{mode:0o600});
    if (verificationMode && process.platform === 'win32') verificationStartup = createVerificationStartup();
    try {
      const saved = JSON.parse(await fs.readFile(configPath(), 'utf8'));
      for (const key of ['startup', 'autoUnlock']) if (typeof saved[key] === 'boolean') preferences[key] = saved[key];
      for (const key of ['storageDir', 'cacheDir', 'driveLetter', 'remoteRepository']) if (typeof saved[key] === 'string') preferences[key] = saved[key];
      if (normalizeDriveName(saved.driveName) !== null) preferences.driveName = normalizeDriveName(saved.driveName);
      if (['folder', 'privateGit'].includes(saved.transport)) preferences.transport = saved.transport;
      if (['responsive', 'throughput'].includes(saved.performanceMode)) preferences.performanceMode = saved.performanceMode;
      if (saved.historyRetentionDays === null || (Number.isInteger(saved.historyRetentionDays) && saved.historyRetentionDays >= 1 && saved.historyRetentionDays <= 36500)) preferences.historyRetentionDays = saved.historyRetentionDays;
    } catch { /* First launch or invalid settings uses defaults. */ }
    try { vaultSessions.setSavedSessions(await sessionSettings.load()); }
    catch { sessionSettingsError = 'Saved vault session settings could not be read safely. The original file was preserved. Keep the original encrypted cache folders and repair the settings before saving session changes.'; }
    if (background) {
      await runClosedRegistryTask();
      shuttingDown = true;
      app.quit();
      return;
    }
    applyStartup(vaultSessions.rows.get('main').preferences.startup);
    cachedStartupRegistration=startupRegistration();
    try { Object.assign(buildMetadata, JSON.parse(await fs.readFile(path.resolve(directory,'../shared/build-metadata.json'),'utf8'))); } catch { /* Development builds have no invented build date. */ }
    features=createFeatureServices({isPackaged:app.isPackaged,nativeProfilePrompt:context=>nativeProfileDialog.authenticate(context),cancelNativeProfilePrompt:()=>nativeProfileDialog.cancelAll(),nativeRequest:(method,params)=>{if(verificationMode||testMode||!helper)throw Error('Protected native server supervision is unavailable.');if(typeof method==='string'&&method.startsWith('managedOllama.')&&!['managedOllama.start','managedOllama.status','managedOllama.stop','managedOllama.close'].includes(method))throw new Error('The native runtime ownership service is unavailable.');return helper.request(method,params);},accessibilityState:()=>readRuntimeAccessibility(app),dataDirectory:app.getPath('userData'),applicationRoot:path.resolve(directory,'../..'),sandboxDirectory:app.isPackaged?path.join(process.resourcesPath,'converter'):path.resolve('out/converter'),safeStorage,dialog:uiDialog,getWindow:()=>window,getMainFrame:()=>window?.webContents.mainFrame,openPath,openExternal:url=>shell.openExternal(url),onConverterDiagnostic:record=>console.warn('Converter initialization:',JSON.stringify(record)),emit:(feature,data)=>{if(feature==='workflow')browserHandoff?.observeDownload(data);window?.webContents.send('feature:event',feature,data);}});
    app.on('accessibility-support-changed', () => { if(!shuttingDown)window?.webContents.send('feature:event','personalization',{type:'accessibilityState',state:readRuntimeAccessibility(app)}); });
    updates=createUpdateService({app,autoUpdater,dialog:uiDialog,autoSchedule:!verificationMode&&!testMode,isActiveWork:hasActiveWork,acquireInstallLease:acquireUpdateLease,prepareRestart:prepareUpdateRestart,getLanguage:()=>updateLanguage});
    updates.on('status',()=>{void updateStatus().then(snapshot=>window?.webContents.send('feature:event','updates',{snapshot})).catch(()=>{});});
    localAdapter=createLocalAdapter({isAuthenticated:()=>!state.locked&&state.lockVerified!==false,authorizePair:async({origin})=>(await uiDialog.showMessageBox(window,{type:'question',buttons:['Reject','Pair browser'],defaultId:0,cancelId:0,title:'Pair browser tools',message:'Allow this browser to use local tools?',detail:origin+' will be able to operate approved workflows until the drive locks or the session expires.'})).response===1,dispatch:request});
    window = new DesktopBrowserWindow({ width: 1180, height: 850, minWidth: 360, minHeight: 480, frame: false, show: false, backgroundColor: '#f7f9f8', webPreferences: { preload: path.join(directory, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true } });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', (event, url) => { if(url!==rendererURL)event.preventDefault(); });
    window.webContents.on('will-attach-webview', event => event.preventDefault());
    let rendererRecoveries=0;
    window.webContents.on('render-process-gone',()=>{if(!shuttingDown&&rendererRecoveries++<3)void window.loadFile(rendererPath);});
    window.webContents.session.setPermissionRequestHandler((contents, permission, callback, details) => { if (contents === window.webContents && trustedFrame({ sender: contents, senderFrame: details?.requestingFrame ?? contents.mainFrame }, window, rendererURL)) toolbox.permissionHandler(contents, permission, callback, details); else callback(false); });
    window.webContents.session.setDisplayMediaRequestHandler((request, callback) => { if (trustedFrame({ sender: window.webContents, senderFrame: request.frame }, window, rendererURL)) toolbox.displayMediaHandler(request, callback); else callback({}); });
    browserHandoff=createBrowserHandoffLifecycle({pairingCodes,...features.browserProfileAdapters,...features.browserSchoolAdapters,...features.browserElementLockAdapters,...features.browserServerAdapters,...features.browserUnlockLadderAdapters,...features.browserPublishAdapters,...features.browserStatusAdapters,confirmAction:context=>browserConfirm.confirm(context),hasVisibleWindow:()=>Boolean(window&&!window.isDestroyed()&&window.isVisible()&&!window.isMinimized()),focusAuthenticator:()=>{showWindow();window.webContents.send('feature:event','access',{type:'focusAuthenticator'});},revokeProfileAuthority:()=>features.revokeBrowserProfileAuthority(),readUpdateState:()=>({desktopVersion:app.getVersion(),status:updates?.status()}),disposeBrowserConversion:pair=>features.disposeBrowserConversion(pair),browserConversion:(message,context)=>features.browserConversion(message,context),openEditor:context=>features.openBrowserEditor(context),readProtectionStatus:()=>features.readBrowserProtectionStatus(),hostDirectory:app.isPackaged?path.join(process.resourcesPath,'browser-host'):path.resolve('out/browser-host'),verificationMode:verificationMode||testMode,isUnlocked:()=>!state.locked&&state.lockVerified!==false,canAdmit:()=>!quitPending&&!shuttingDown&&!updateInstallLease,onProposal:item=>features.receiveBrowserProposal(item),authorizePair:async({origin,codeMatched})=>{
      if(!window||window.isDestroyed())return false;
      const answer=await uiDialog.showMessageBox(window,{type:'question',buttons:['Reject · 拒絕','Pair downloads · 配對下載'],defaultId:0,cancelId:0,title:'Pair browser downloads · 配對瀏覽器下載',message:'Allow download proposals from this origin? · 允許此來源提出下載建議？',detail:origin+(codeMatched===true?'\nThe extension entered the code shown on this desktop.\n擴充功能輸入咗呢部桌面顯示嘅代碼。':'')+'\nThis origin allowlist cannot authenticate a manually launched same-user process. Pairing lasts up to 15 minutes and ends when the drive locks. Each download still needs its own destination choice and Start confirmation.\n來源允許清單無法驗證手動啟動嘅同用戶程序。配對最多維持 15 分鐘，磁碟鎖定就撤銷。每次下載仍要獨立選擇目的地同確認開始。'});return answer.response===1;
    }});
    // Self-healing: after an update whose installer hook did not finish, the registered manifest can still name a removed version's host.
    // The manifest folder is fixed inside the Squirrel install root, so the profile in use never moves the registry keys; outside that layout nothing is touched.
    if (process.platform === 'win32' && app.isPackaged && !verificationMode) { try { const manifestDirectory = fixedManifestDirectory(process.execPath); if (manifestDirectory) repairNativeHostRegistration({ hostDirectory: path.win32.join(process.resourcesPath, 'browser-host'), installRoot: path.win32.dirname(process.execPath), manifestDirectory, legacyUserData: app.getPath('userData') }); } catch { /* pairing reports its own unavailable state */ } }
    await browserHandoff.initialize();
    ipcMain.handle('vault:request', async (event, method, params, sessionId) => { if (!trustedFrame(event, window, rendererURL)) throw new Error('Untrusted request source.'); return request(method, params,{senderFrame:event.senderFrame},sessionId); });
    ipcMain.handle('toolbox:write', async (event, id, data) => { if (!trustedFrame(event, window, rendererURL) || typeof id !== 'string' || !(data instanceof ArrayBuffer || ArrayBuffer.isView(data))) throw new Error('Untrusted request source.'); return toolbox.write(id, data); });
    ipcMain.handle('feature:request', async (event, feature, action, params) => { if (!trustedFrame(event, window, rendererURL)) throw new Error('Untrusted request source.'); const request = validateFeatureRequest(feature, action, params); if (request.feature === 'toolbox') return toolbox.dispatch(request.action, request.payload); return vaultSessions.run(() => featureRequest(request.feature, request.action, request.payload,{senderFrame:event.senderFrame})); });
    ipcMain.handle('vault:verification-quit', async event => {
      if (!verificationMode || !verificationStartup || !trustedFrame(event, window, rendererURL)) throw new Error('Verification quit is unavailable.');
      const active=await vaultSessions.operations();
      if (operation || (registrySync.pending && !registrySync.personPaused) || await features.pending() || active.some(item=>['queued','running','cancelling','pausing'].includes(item.state))) throw new Error('Wait for the current work to finish.');
      if (helper) await perform('unmounting', lockAllVaults);
      const proof = verificationStartup.restore();
      if (!vaultSessions.safelyLocked) throw new Error('All vaults must confirm that they are locked.');
      await closeBrowserHandoff();await updates?.dispose();await localAdapter?.close();await features.close();await registryLogin.close();registrySync.close();await vaultImages.close();await fs.rm(sessionMarkerPath(),{force:true});shuttingDown = true; helper?.dispose();
      setTimeout(() => app.quit(), 250);
      return proof;
    });
    window.on('close', createWindowCloseHandler({
      isShuttingDown: () => shuttingDown, isTestMode: () => testMode, liveServers: () => features?.liveServers() ?? [],
      isBusy: () => Boolean(hubDrive.pending || vaultSessions.switching || vaultSessions.foreground > 0),
      showWindow, hideWindow: () => { window.hide(); void trayNotice.maybeShow(); }, quit: () => quit(),
      askBusyChoice: () => uiDialog.showMessageBox(window, { type: 'info', buttons: ['Keep open · 保持開啟'], defaultId: 0, cancelId: 0,
        title: 'A drive action is still running · 磁碟工作仍在進行',
        message: 'The restore or mount is still working. This window will stay open so you can see its result. · 還原或者掛載仍在進行。視窗會保持開啟，等你睇到結果。' }),
      askChoice: async servers => {
        const names = servers.slice(0, 5).map(item => '• ' + item.name).join('\n') + (servers.length > 5 ? '\n• +' + (servers.length - 5) : '');
        const answer = await uiDialog.showMessageBox(window, {
          type: 'question', buttons: ['Keep running in the tray · 保持喺系統匣運行', 'Stop servers and quit · 停止伺服器並結束', 'Cancel · 取消'], defaultId: 0, cancelId: 2,
          title: 'A server is still running · 仲有伺服器運行緊', message: 'What should happen to the running Minecraft server? · 運行緊嘅 Minecraft 伺服器要點處理？',
          detail: names + '\n\nServers running in a container or on an SSH host keep running after you quit. · 容器或者 SSH 主機上面嘅伺服器喺結束之後會繼續運行。'
        });
        return closeChoiceFromResponse(answer.response);
      }
    }));
    // Windows ends the session (shutdown, restart, sign-out): lock the drive in
    // the few seconds available. The query phase can still be vetoed by another
    // program, so it only commits the journal; the definitive event locks.
    sessionEnd = createSessionEnd({
      forceLock: async options => {
        const results = await vaultSessions.each('forceLock', options);
        state = vaultSessions.selected.state; publish();
        return { locked: results.every(result => result?.locked === true) && vaultSessions.safelyLocked };
      },
      flushJournal: async () => ({ flushed: (await vaultSessions.each('flushJournal')).every(result => result?.flushed === true) }),
      isMounted: () => Boolean(helper) && !vaultSessions.safelyLocked,
      clearMarker: () => fs.rm(sessionMarkerPath(), { force: true }),
      beforeLock: () => { browserHandoff?.revoke('lock'); localAdapter?.revoke(); }
    });
    window.on('query-session-end', () => { void sessionEnd.suspend(); });
    window.on('session-end', () => { void sessionEnd.end(); });
    powerMonitor.on('suspend', () => { void sessionEnd.suspend(); });
    powerMonitor.on('shutdown', () => { void sessionEnd.end(); });
    tray = new Tray(desktopIcon); updateTray(); tray.on('double-click', showWindow); tray.on('right-click', () => void openTrayCard());
    await window.loadFile(rendererPath);
    if ((!process.argv.includes('--startup') && !process.argv.includes('--registry-sync')) || testMode) showWindow();
    if (process.platform === 'win32') {
      const executable = app.isPackaged ? path.join(process.resourcesPath, 'native/MaterialFileEncryptor.Host.exe') : path.resolve('out/native/MaterialFileEncryptor.Host.exe');
      const nativeClient = new NativeClient(executable,{managedDataRoot:app.getPath('userData')});
      vaultSessions.client = nativeClient;
      helper = { request: (method, params) => vaultSessions.request(method, params), dispose: () => nativeClient.dispose() };
      nativeClient.on('slow', warning => {
        // Do not attribute an unidentified slow response to a different vault.
        if (window && !window.isDestroyed()) window.webContents.send('vault:state', { ...snapshot(), nativeWarning: warning.message });
      });
      attachPartHydration(nativeClient, splitStorage);
      nativeClient.on('status', (result, sessionId) => {
        if (result && typeof result.locked === 'boolean') {
          if (result.locked === false) splitStorage.noteActivity(sessionId);
          noteDriveStatus(sessionId, result);
          if (vaultSessions.accept(sessionId, nativeState(result))) state = vaultSessions.selected.state;
          publish();
        }
      });
      nativeClient.on('exit', () => { vaultSessions.failAll(); state = vaultSessions.selected.state; publish(); });
      try { await vaultSessions.run(() => vaultSessions.restore(preferences)); }
      catch { sessionSettingsError = 'Some saved vault sessions could not be restored. Their encrypted storage and cache choices were retained; restart to retry. No secondary vault was automatically unlocked.'; }
      try { await vaultSessions.run(async () => { await backend('statusSummary'); await backend('setPerformanceMode', { mode: preferences.performanceMode }); if (!process.argv.includes('--registry-sync') && preferences.autoUnlock && preferences.storageDir) { const startup = startupUnlockRequests(preferences); await backend('autoUnlock', startup.unlock); await backend('setHistoryRetention', { days: preferences.historyRetentionDays }); await backend('mount', startup.mount); void ensureStandardPartSize(); } }); } catch (error) { state.driver.checking = false; state.sync.error = error.message; publish(); }
    } else { state.driver.checking = false; state.driver.error = 'Windows and WinFsp are required to mount a drive.'; publish(); }
    if (!verificationMode && !testMode) {
      try { await autoBackup.initialize(); }
      catch { sessionSettingsError = 'Registry schedule settings could not be read safely. The original configuration was retained for recovery.'; publish(); }
      void runRegistryDue().catch(() => {});
      registryTimer = setInterval(() => { void runRegistryDue().catch(() => {}); }, 30000); registryTimer.unref();
      const autoBackupTimer = setInterval(() => { void runAutoBackupDue().catch(() => {}); }, 10000); autoBackupTimer.unref();
    }
    if (!handleIncomingShare(process.argv)) await handleExplorerCopy(process.argv);
  }).catch(handleStartupFailure);
  app.on('before-quit', event => {
    if (shuttingDown || testMode) return;
    event.preventDefault();
    // During session end there is no time for the interactive quit flow: finish
    // the bounded lock, then leave.
    if (sessionEnd?.ending) void sessionEnd.end().finally(() => { shuttingDown = true; helper?.dispose(); setImmediate(() => app.quit()); });
    else void quit();
  });
  app.on('window-all-closed', async () => { if (testMode) {await closeBrowserHandoff();verificationStartup?.restore(); shuttingDown = true; helper?.dispose(); app.quit(); } });
}
