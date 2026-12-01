import {resolveProfileFolder} from './bootstrap.js';
import fs from 'node:fs/promises';

/**
 * Decides which folder is the user-data folder at start, and when a pending profile move may run.
 *
 * A move copies the live profile, so it must only run in the one instance that owns that profile. The single-instance
 * lock is taken with the user-data path set to the folder that is live right now; only an instance that obtained the
 * lock applies the move. Without the lock, pending stays untouched and the start continues on the old folder, so the
 * normal second-instance path runs. After a move the lock is released before returning, so the application's own
 * lock request runs against the final folder.
 *
 * Injected so it can be tested without Electron: setUserData(folder), requestLock(), releaseLock().
 */
export async function chooseProfileFolder({store, defaultFolder, setUserData, requestLock, releaseLock, lockAllowed = true, resolve = resolveProfileFolder, fsApi = fs}) {
  const state = await store.read();
  if (!state.pending) {
    const result = await resolve({store, defaultFolder, fsApi});
    setUserData(result.folder);
    return {...result, moved: false};
  }
  let live = defaultFolder;
  if (state.profileFolder) { try { const info = await fsApi.lstat(state.profileFolder); if (info.isDirectory() && !info.isSymbolicLink()) live = state.profileFolder; } catch { /* unreachable: the default is live */ } }
  setUserData(live);
  if (!lockAllowed || !requestLock()) return {folder: live, state, moved: false, deferred: true};
  try {
    const result = await resolve({store, defaultFolder, fsApi});
    setUserData(result.folder);
    return {...result, moved: true};
  } finally { releaseLock(); }
}
