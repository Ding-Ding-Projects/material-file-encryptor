import fs from 'node:fs/promises';
import {validateFolder, normalize, refusalMessage} from './folder-rules.js';
import {measureFolder, copyAndVerify, removeVerifiedSource, MoveError} from './mover.js';

/**
 * Main-process service behind the Folders settings. The renderer only ever names a folder and a mode; every rule is
 * re-checked here, against facts the renderer cannot supply (install folders, drive folders, free space).
 *
 * The profile folder is switched at the next start, before anything opens a file in it (see bootstrap.js). The save
 * folder is only a default destination for saved files, so it can be copied and switched at once.
 */
export const MODES = Object.freeze(['move', 'copy', 'fresh']);

export function createDataFolderService({
  store, defaultProfile, liveProfile, defaultSave, context = () => ({}), pickFolder = async () => null,
  profileRecorder = null, saveRecorder = null, fsApi = fs, copy = copyAndVerify, measure = measureFolder, removeSource = removeVerifiedSource,
  verifyHistory = async () => true, now = Date.now,
} = {}) {
  let busy = false;
  const defaults = {profile: () => defaultProfile, save: defaultSave};
  const effectiveSave = state => state.saveFolder || defaults.save();
  const refusal = code => ({ok: false, code, message: refusalMessage(code)});

  async function validationContext(which, state) {
    const base = context();
    const source = which === 'profile' ? liveProfile : state.saveFolder;
    let neededBytes = 0;
    if (source) { try { neededBytes = (await measure(source, {fsApi})).bytes; } catch { neededBytes = 0; } }
    return {...base, current: source || null, other: which === 'profile' ? (state.saveFolder || null) : liveProfile, neededBytes};
  }

  async function check(which, candidate) {
    if (!['profile', 'save'].includes(which)) throw new Error('Unknown folder.');
    const state = await store.read();
    const sameAsDefault = typeof candidate === 'string' && normalize(candidate) === normalize(defaults[which]());
    const result = await validateFolder(candidate, {...(await validationContext(which, state)), requireEmpty: !sameAsDefault});
    return result;
  }

  async function status() {
    const state = await store.read();
    const saveCurrent = effectiveSave(state);
    return {
      profile: {current: liveProfile, default: defaultProfile, custom: Boolean(state.profileFolder), chosen: state.profileFolder, pending: state.pending, restartRequired: Boolean(state.pending)},
      save: {current: saveCurrent, default: defaults.save(), custom: Boolean(state.saveFolder)},
      history: {profile: profileRecorder ? {...profileRecorder.status} : null, save: saveRecorder ? {...saveRecorder.status} : null},
      removable: state.removable, lastResult: state.lastResult, modes: MODES,
    };
  }

  async function choose(which) {
    const picked = await pickFolder(which);
    if (!picked) return {picked: null};
    return {picked, validation: await check(which, picked)};
  }

  async function set({which, path: candidate, mode}) {
    if (!['profile', 'save'].includes(which) || !MODES.includes(mode)) throw new Error('Invalid folder request.');
    if (busy) return refusal('BUSY');
    busy = true;
    try {
      const state = await store.read();
      const sameAsDefault = typeof candidate === 'string' && normalize(candidate) === normalize(defaults[which]());
      const validation = await check(which, candidate);
      if (!validation.ok) return validation;
      const target = validation.path;
      if (which === 'profile') {
        const reuse = sameAsDefault && Boolean(state.profileFolder) && await exists(target, fsApi);
        await store.write({...state, pending: {to: target, mode: reuse ? 'reuse' : mode, from: liveProfile, requestedAt: now()}});
        return {ok: true, applied: false, restartRequired: true, mode: reuse ? 'reuse' : mode, path: target};
      }
      // Only a folder the person chose earlier has data of ours to carry over; the default save location is the
      // person's own Documents folder and is never copied or offered for removal.
      const source = state.saveFolder;
      let copied = null;
      if (source && mode !== 'fresh' && normalize(source) !== normalize(target) && await exists(source, fsApi)) {
        try { copied = await copy({from: source, to: target, fsApi}); }
        catch (error) {
          await store.write({...state, lastResult: {kind: 'save', ok: false, code: String(error?.code || 'COPY_FAILED'), message: String(error?.message || 'The copy failed.'), at: now()}});
          return {ok: false, code: String(error?.code || 'COPY_FAILED'), message: String(error?.message || 'The copy failed.'), oldFolderKept: true};
        }
      } else await fsApi.mkdir(target, {recursive: true});
      const next = await store.write({...state, saveFolder: sameAsDefault ? null : target,
        removable: mode === 'move' && copied ? {path: source, kept: target, which: 'save'} : state.removable,
        lastResult: {kind: 'save', ok: true, code: 'SAVE_FOLDER_SET', message: 'The save folder was changed.', at: now()}});
      saveRecorder?.note('save folder changed');
      return {ok: true, applied: true, restartRequired: false, path: target, copied, removable: next.removable};
    } finally { busy = false; }
  }

  async function reset(which) {
    if (!['profile', 'save'].includes(which)) throw new Error('Unknown folder.');
    const state = await store.read();
    if (which === 'profile') {
      if (!state.profileFolder && !state.pending) return {ok: true, applied: true, unchanged: true};
      if (!state.profileFolder) { await store.write({...state, pending: null}); return {ok: true, applied: true, pendingCancelled: true}; }
      const target = defaultProfile;
      const reuse = await exists(target, fsApi) && (await fsApi.readdir(target)).length > 0;
      if (!reuse) {
        const validation = await validateFolder(target, {...(await validationContext('profile', state)), requireEmpty: true});
        if (!validation.ok) return validation;
      }
      await store.write({...state, pending: {to: target, mode: reuse ? 'reuse' : 'copy', from: liveProfile, requestedAt: now()}});
      return {ok: true, applied: false, restartRequired: true, mode: reuse ? 'reuse' : 'copy', path: target};
    }
    if (!state.saveFolder) return {ok: true, applied: true, unchanged: true};
    await store.write({...state, saveFolder: null, lastResult: {kind: 'save', ok: true, code: 'SAVE_FOLDER_RESET', message: 'The save folder is back to the default. Files in the old folder were left where they are.', at: now()}});
    return {ok: true, applied: true, path: defaults.save()};
  }

  async function cancelPending() {
    const state = await store.read();
    if (state.pending) await store.write({...state, pending: null});
    return {ok: true};
  }

  /** Offered only after a verified move, and only once the old folder is no longer the live profile. */
  async function removeOld() {
    const state = await store.read();
    const entry = state.removable;
    if (!entry) return refusal('NOTHING_TO_REMOVE');
    if (entry.which === 'profile' && normalize(entry.path) === normalize(liveProfile)) return refusal('STILL_LIVE');
    if (busy) return refusal('BUSY');
    busy = true;
    try {
      if (!(await verifyHistory(entry.path, entry.kept))) return {ok: false, code: 'HISTORY_NOT_VERIFIED', message: 'The new folder does not hold the old folder\'s history, so nothing is removed.'};
      try { await removeSource({source: entry.path, kept: entry.kept, fsApi}); }
      catch (error) { return {ok: false, code: String(error?.code || 'REMOVE_FAILED'), message: String(error instanceof MoveError ? error.message : 'The old folder could not be removed.')}; }
      await store.write({...state, removable: null, lastResult: {kind: entry.which, ok: true, code: 'OLD_FOLDER_REMOVED', message: 'The old folder was removed after verifying the new one.', at: now()}});
      return {ok: true, removed: entry.path};
    } finally { busy = false; }
  }

  return {
    status, check, choose, set, reset, cancelPending, removeOld,
    saveFolder: async () => effectiveSave(await store.read()),
    customSaveFolder: async () => (await store.read()).saveFolder,
    noteSettled: (which, why) => (which === 'save' ? saveRecorder : profileRecorder)?.note(why),
    get pending() { return busy; },
  };
}

async function exists(folder, fsApi) { try { await fsApi.lstat(folder); return true; } catch { return false; } }
