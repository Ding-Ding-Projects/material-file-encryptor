import path from 'node:path';
import {createExtensionsService, EXTENSION_ACTIONS} from './service.js';

export {EXTENSION_ACTIONS} from './service.js';
export {validateManifest, parseManifest, HOOKS, RUNTIMES, API_VERSION} from './manifest.js';
export {PERMISSIONS} from './permissions.js';

/** Built-in extensions ship in the repository's `extensions/builtin` folder, beside the packaged app's resources when packaged. */
export function builtinExtensionsDirectory(applicationRoot) {
  if (!applicationRoot) return null;
  return applicationRoot.endsWith('.asar') ? path.join(path.dirname(applicationRoot), 'extensions', 'builtin') : path.join(applicationRoot, 'extensions', 'builtin');
}

/**
 * Main-process registration. `createFeatureServices` calls this once and routes the `extensions` feature to `dispatch`; the
 * desktop calls `notify('drive.unlocked')` and `notify('drive.locked')` when those happen.
 */
export function registerExtensionsFeature({dataDirectory, applicationRoot, dialog, getWindow, openPath, emit = () => {}, getDriveState}) {
  return createExtensionsService({
    dataDirectory, builtinDirectory: builtinExtensionsDirectory(applicationRoot), getDriveState, openPath,
    emit: data => emit('extensions', data),
    pickFolder: async () => { const result = await dialog.showOpenDialog(getWindow(), {title: 'Choose an extension folder · 揀擴充功能資料夾', properties: ['openDirectory']}); return result.canceled ? null : result.filePaths[0] ?? null; },
    pickDestination: async () => { const result = await dialog.showOpenDialog(getWindow(), {title: 'Choose where to copy the encrypted storage · 揀加密儲存要複製去邊', properties: ['openDirectory', 'createDirectory']}); return result.canceled ? null : result.filePaths[0] ?? null; }
  });
}

export const EXTENSION_FEATURE = Object.freeze({feature: 'extensions', actions: EXTENSION_ACTIONS, passiveReads: ['extensions:list', 'extensions:catalog', 'extensions:runs', 'extensions:actionsForFile']});
