import path from 'node:path';
import {withEntry, withoutEntry, splitPath, comparable} from './path-value.js';
import {stableBinDirectory, writeLauncher, removeLauncher, COMMAND_NAME, launcherPath} from './launcher.js';

/**
 * Puts the application's command on the per-user PATH at install and update, and removes only its own entry at
 * uninstall. All registry access goes through the injected adapter; nothing here elevates. A failure is returned as
 * a reason and never thrown, so a PATH problem can never fail the install.
 */
function commandOwnedElsewhere({raw, binDirectory, env, exists}) {
  const own = comparable(binDirectory, env);
  for (const segment of splitPath(raw)) {
    if (segment.trim() === '' || comparable(segment, env) === own) continue;
    const folder = segment.trim().replace(/^"(.*)"$/, '$1');
    for (const extension of ['.cmd', '.exe', '.bat', '.com']) if (exists(path.win32.join(folder, `${COMMAND_NAME}${extension}`))) return folder;
  }
  return null;
}

export function installPathCommand({adapter, broadcast = () => {}, localAppData, execPath, env = {}, fsApi, exists = () => false}) {
  try {
    const binDirectory = stableBinDirectory(localAppData);
    const launcher = writeLauncher({binDirectory, target: execPath, ...(fsApi ? {fsApi} : {})});
    if (!launcher.written) return {ok: false, reason: launcher.reason, changed: false};
    const current = adapter.read();
    if (current && !adapter.allowedTypes.has(current.type)) return {ok: false, reason: 'UNEXPECTED_PATH_TYPE', changed: false};
    const raw = current ? current.value : '';
    // Our folder goes last, so a program that already owns the name on PATH keeps working and keeps winning.
    const shadowed = commandOwnedElsewhere({raw, binDirectory, env, exists});
    const next = withEntry(raw, binDirectory, env);
    if (next === null) return {ok: true, changed: false, binDirectory, ...(shadowed ? {shadowedBy: shadowed} : {})};
    adapter.write(next, current ? current.type : 'REG_EXPAND_SZ');
    broadcast();
    return {ok: true, changed: true, binDirectory, ...(shadowed ? {shadowedBy: shadowed} : {})};
  } catch (error) { return {ok: false, reason: 'PATH_UPDATE_FAILED', detail: String(error?.message || error), changed: false}; }
}

export function removePathCommand({adapter, broadcast = () => {}, localAppData, env = {}, fsApi}) {
  try {
    const binDirectory = stableBinDirectory(localAppData);
    const current = adapter.read();
    let changed = false;
    if (current && adapter.allowedTypes.has(current.type)) {
      const next = withoutEntry(current.value, binDirectory, env);
      if (next !== null) { adapter.write(next, current.type); changed = true; broadcast(); }
    }
    const removed = removeLauncher({binDirectory, ...(fsApi ? {fsApi} : {})});
    return {ok: true, changed, launcherRemoved: removed.removed, launcher: launcherPath(binDirectory)};
  } catch (error) { return {ok: false, reason: 'PATH_REMOVE_FAILED', detail: String(error?.message || error), changed: false}; }
}
