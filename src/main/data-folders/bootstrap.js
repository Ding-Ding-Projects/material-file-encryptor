import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {copyAndVerify} from './mover.js';

/**
 * The bootstrap file holds the two folder choices. It must be readable before the application's user-data folder is
 * decided, so it lives in its own small folder beside, never inside, the profile folder. Removing an old profile
 * folder can therefore never remove the file that says where the new one is.
 */
export const BOOTSTRAP_FILE = 'data-folders.json';
const EMPTY = Object.freeze({version: 1, profileFolder: null, saveFolder: null, pending: null, removable: null, lastResult: null});

export const bootstrapFolder = appData => path.join(appData, 'material-file-encryptor-folders');

const clean = value => ({
  version: 1,
  profileFolder: typeof value?.profileFolder === 'string' && path.isAbsolute(value.profileFolder) ? value.profileFolder : null,
  saveFolder: typeof value?.saveFolder === 'string' && path.isAbsolute(value.saveFolder) ? value.saveFolder : null,
  pending: value?.pending && typeof value.pending.to === 'string' && path.isAbsolute(value.pending.to) && ['move', 'copy', 'fresh', 'reuse'].includes(value.pending.mode)
    ? {to: value.pending.to, mode: value.pending.mode, from: typeof value.pending.from === 'string' ? value.pending.from : null, requestedAt: Number(value.pending.requestedAt) || 0} : null,
  removable: typeof value?.removable?.path === 'string' && typeof value.removable.kept === 'string' && path.isAbsolute(value.removable.path) && path.isAbsolute(value.removable.kept)
    ? {path: value.removable.path, kept: value.removable.kept, which: value.removable.which === 'save' ? 'save' : 'profile'} : null,
  lastResult: value?.lastResult && typeof value.lastResult === 'object' ? {kind: String(value.lastResult.kind || ''), ok: value.lastResult.ok === true, code: String(value.lastResult.code || ''), message: String(value.lastResult.message || '').slice(0, 300), at: Number(value.lastResult.at) || 0} : null,
});

export function createBootstrapStore({folder, fsApi = fs}) {
  const file = path.join(folder, BOOTSTRAP_FILE);
  return {
    file,
    async read() {
      try { return clean(JSON.parse(await fsApi.readFile(file, 'utf8'))); }
      catch { return clean(EMPTY); }
    },
    async write(next) {
      const value = clean(next);
      await fsApi.mkdir(folder, {recursive: true});
      const temporary = `${file}.${randomBytes(4).toString('hex')}.tmp`;
      await fsApi.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
      await fsApi.rename(temporary, file);
      return value;
    },
  };
}

async function reachable(folder, fsApi) { try { const info = await fsApi.lstat(folder); return info.isDirectory() && !info.isSymbolicLink(); } catch { return false; } }

/**
 * Runs before app.setPath('userData', ...). Applies a pending profile move (copy, verify, switch) and returns the
 * folder the application must use. A failed move keeps the old folder live; an unreachable chosen folder is reported
 * in lastResult, the default is used for this run, and the choice is kept so the person can point at it again.
 */
export async function resolveProfileFolder({store, defaultFolder, fsApi = fs, copy = copyAndVerify, now = Date.now}) {
  let state = await store.read();
  if (state.pending) {
    const source = state.profileFolder || defaultFolder;
    const pending = state.pending;
    try {
      if (pending.mode === 'move' || pending.mode === 'copy') await copy({from: source, to: pending.to, fsApi});
      else if (pending.mode === 'fresh') await fsApi.mkdir(pending.to, {recursive: true});
      const toDefault = path.resolve(pending.to).toLowerCase() === path.resolve(defaultFolder).toLowerCase();
      state = await store.write({...state, profileFolder: toDefault ? null : pending.to, pending: null,
        removable: pending.mode === 'move' ? {path: source, kept: pending.to, which: 'profile'} : state.removable,
        lastResult: {kind: 'profile', ok: true, code: 'MOVED', message: 'The profile folder was moved after verifying the copy.', at: now()}});
    } catch (error) {
      state = await store.write({...state, pending: null, lastResult: {kind: 'profile', ok: false, code: String(error?.code || 'MOVE_FAILED'), message: String(error?.message || 'The move failed.'), at: now()}});
    }
  }
  const chosen = state.profileFolder;
  if (!chosen) return {folder: defaultFolder, state};
  if (await reachable(chosen, fsApi)) return {folder: chosen, state};
  state = await store.write({...state, lastResult: {kind: 'profile', ok: false, code: 'UNREACHABLE', message: 'The chosen profile folder is not reachable. The default folder is used until you point at it again or reset.', at: now()}});
  return {folder: defaultFolder, state, unreachable: chosen};
}
