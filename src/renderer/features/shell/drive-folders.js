import {openContextMenu} from '../../../shared/surface/overlay.js';
import {text} from '../../../shared/surface/registry.js';

/** The three encrypted folders of a drive. Each holds ciphertext only, so opening one shows nothing readable. */
export const DRIVE_FOLDERS = Object.freeze([
  ['storage', 'Open encrypted storage folder', '開啟加密儲存資料夾'],
  ['cache', 'Open encrypted cache folder', '開啟加密快取資料夾'],
  ['parts', 'Open encrypted parts folder', '開啟加密部份資料夾']
]);
export const DRIVE_FOLDERS_LABEL = Object.freeze(['Open a drive folder', '開啟磁碟資料夾']);

export function driveFolderItems(sessionId, open) {
  return DRIVE_FOLDERS.map(([which, en, yue]) => ({id: `drive-folder:${which}`, icon: 'folder', label: text(en, yue), run: () => open(sessionId, which)}));
}

/** Opens the menu of folders for one drive beside the control that asked for it. */
export function openDriveFolderMenu({anchor, event, language, sessionId, open}) {
  return openContextMenu({anchor, event, target: anchor, language, items: driveFolderItems(sessionId, open)});
}
