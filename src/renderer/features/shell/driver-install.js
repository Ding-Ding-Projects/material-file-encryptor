/**
 * WinFsp is bundled with the app. When the driver is missing, the app installs its own bundled copy in place:
 * no download, no "install it yourself" message. This file holds the words and the result rules; the main process
 * runs the bundled, hash-checked installer and returns its exit code.
 */

/** Windows Installer exit codes the app explains. Anything else is reported with its number. */
export function describeMsiExit(code) {
  switch (Number(code)) {
    case 0: return {outcome: 'installed', restart: false};
    case 1641: case 3010: return {outcome: 'installed', restart: true};
    case 1602: return {outcome: 'cancelled', reason: 'The installation was cancelled, or Windows administrator permission was not given.'};
    case 1618: return {outcome: 'failed', reason: 'Another installation is already running. Wait for it to finish, then retry.'};
    case 1603: return {outcome: 'failed', reason: 'Windows Installer reported a fatal error (1603). The installer log has the details.'};
    case 1625: return {outcome: 'failed', reason: 'A Windows policy does not allow this installation (1625). Ask the administrator of this PC.'};
    default: return {outcome: 'failed', reason: `Windows Installer stopped with exit code ${Number(code)}.`};
  }
}

const YUE = Object.freeze({
  'Drive mounting needs Windows': '掛載磁碟要用 Windows',
  'This computer is not running Windows, so the drive cannot be mounted here. Encrypted storage can still be configured.': '呢部電腦唔係行緊 Windows，所以喺度掛載唔到磁碟。加密儲存仍然可以設定。',
  'Installing the bundled WinFsp driver': '安裝緊內附嘅 WinFsp 驅動程式',
  'Windows may ask for administrator permission. The drive can be mounted as soon as the installation finishes.': 'Windows 可能會問你要管理員權限。安裝完成之後就可以掛載磁碟。',
  'Drive mounting is unavailable': '掛載唔到磁碟',
  'The bundled WinFsp driver could not be started on this PC.': '呢部電腦開唔到內附嘅 WinFsp 驅動程式。',
  'WinFsp is not installed yet': '仲未安裝 WinFsp',
  'This app includes WinFsp, the driver that mounts encrypted drives in File Explorer. Install the bundled copy here; nothing is downloaded.': '呢個程式內附 WinFsp，即係喺檔案總管掛載加密磁碟嘅驅動程式。喺度安裝內附嘅版本就得，唔使下載任何嘢。',
  'Install bundled WinFsp': '安裝內附 WinFsp',
  'WinFsp installed': '已安裝 WinFsp',
  'WinFsp installed. Restart Windows to finish, then mount the drive.': '已安裝 WinFsp。重新啟動 Windows 完成安裝，然後再掛載磁碟。',
  'WinFsp installation cancelled. Nothing was changed.': '已取消安裝 WinFsp，冇改過任何嘢。',
  'The WinFsp installer is open. Finish it there; the drive page updates by itself.': 'WinFsp 安裝程式已經開咗。喺嗰度完成，磁碟頁面會自己更新。'
});

/** Localizes one of this file's sentences. Unknown text (for example a driver error) is returned as it is. */
export function driverText(text, language = 'en') {
  const yue = YUE[text];
  if (!yue || language === 'en') return text;
  return language === 'yue' ? yue : `${text} · ${yue}`;
}

/** What the drive page says about the driver, and whether it offers the in-place install. */
export function driverNotice({driver = null, windows = true, canInstall = false, installing = false} = {}) {
  if (!driver || driver.checking) return {show: false};
  if (driver.available !== false) return {show: false};
  if (!windows) return {show: true, title: 'Drive mounting needs Windows', text: 'This computer is not running Windows, so the drive cannot be mounted here. Encrypted storage can still be configured.', action: null};
  if (installing) return {show: true, title: 'Installing the bundled WinFsp driver', text: 'Windows may ask for administrator permission. The drive can be mounted as soon as the installation finishes.', action: null, busy: true};
  if (!canInstall) return {show: true, title: 'Drive mounting is unavailable', text: driver.error || 'The bundled WinFsp driver could not be started on this PC.', action: null};
  return {show: true, title: 'WinFsp is not installed yet', text: 'This app includes WinFsp, the driver that mounts encrypted drives in File Explorer. Install the bundled copy here; nothing is downloaded.', action: 'Install bundled WinFsp'};
}

/**
 * Runs one in-place install. `run()` asks the main process to install the bundled MSI and resolves with
 * {exitCode} (or nothing from an older main process that only opened the installer). `refresh()` re-checks the driver.
 * Returns {outcome: 'installed' | 'cancelled' | 'failed' | 'started', restart, reason}.
 */
export async function installBundledDriver({run, refresh = async () => {}, isAvailable = () => false}) {
  let answer;
  try { answer = await run(); }
  catch (error) { return {outcome: 'failed', reason: String(error?.message || error)}; }
  if (!answer || typeof answer.exitCode !== 'number') {
    // An older main process only opened the installer window; the result is known once the driver appears.
    await refresh();
    return isAvailable() ? {outcome: 'installed', restart: false} : {outcome: 'started'};
  }
  const result = describeMsiExit(answer.exitCode);
  await refresh();
  if (result.outcome === 'installed' && !isAvailable() && !result.restart) return {outcome: 'installed', restart: true, note: 'The driver is installed but not yet loaded. Restart Windows if the drive still cannot be mounted.'};
  return result;
}
