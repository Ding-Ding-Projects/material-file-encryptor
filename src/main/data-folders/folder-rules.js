import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';

/**
 * Rules for the two folders a person may choose in Settings: the profile folder and the save folder. Nothing here
 * moves or deletes data; it only decides whether a folder is acceptable and says why not, with a stable code that the
 * interface turns into a localized sentence.
 */
export const REFUSAL = Object.freeze({
  NOT_ABSOLUTE: 'NOT_ABSOLUTE', DRIVE_ROOT: 'DRIVE_ROOT', SYSTEM_FOLDER: 'SYSTEM_FOLDER', INSTALL_FOLDER: 'INSTALL_FOLDER',
  VAULT_FOLDER: 'VAULT_FOLDER', MOUNTED_DRIVE: 'MOUNTED_DRIVE', CACHE_FOLDER: 'CACHE_FOLDER', OTHER_FOLDER: 'OTHER_FOLDER', SOURCE_FOLDER: 'SOURCE_FOLDER',
  NOT_A_FOLDER: 'NOT_A_FOLDER', NOT_EMPTY: 'NOT_EMPTY', LINKED: 'LINKED', NOT_WRITABLE: 'NOT_WRITABLE', NOT_ENOUGH_SPACE: 'NOT_ENOUGH_SPACE',
});

const MESSAGES = {
  NOT_ABSOLUTE: 'Choose a full folder path.', DRIVE_ROOT: 'Choose a folder, not the top of a drive.', SYSTEM_FOLDER: 'That is a system folder.',
  INSTALL_FOLDER: 'That is inside the application install folder.', VAULT_FOLDER: 'That is inside an encrypted drive storage folder.',
  MOUNTED_DRIVE: 'That is on a mounted encrypted drive.', CACHE_FOLDER: 'That is inside an application cache folder.',
  OTHER_FOLDER: 'The profile folder and the save folder cannot be the same or inside each other.', SOURCE_FOLDER: 'The new folder cannot be inside the current one, or contain it.',
  NOT_A_FOLDER: 'That path is not a folder.', NOT_EMPTY: 'That folder is not empty. Choose an empty or new folder.', LINKED: 'Linked folders are not supported.',
  NOT_WRITABLE: 'That folder cannot be written to.', NOT_ENOUGH_SPACE: 'There is not enough free space there.',
  BUSY: 'Another folder change is still running.', NOTHING_TO_REMOVE: 'There is no old folder waiting to be removed.', STILL_LIVE: 'That folder is still the one in use. Restart first.',
};
export const refusalMessage = code => MESSAGES[code] || 'That folder cannot be used.';

export const normalize = (value, platform = process.platform) => { const resolved = path.resolve(String(value)); return platform === 'win32' ? resolved.toLowerCase() : resolved; };
export function isInside(parent, child, platform = process.platform) {
  const relation = path.relative(normalize(parent, platform), normalize(child, platform));
  return relation !== '' && relation !== '..' && !relation.startsWith(`..${path.sep}`) && !path.isAbsolute(relation);
}
const sameOrInside = (parent, child, platform) => normalize(parent, platform) === normalize(child, platform) || isInside(parent, child, platform);

/** Free bytes on the volume that holds (or would hold) the folder. */
export async function freeBytes(folder, {statfs = fs.statfs} = {}) {
  let probe = path.resolve(folder);
  for (let step = 0; step < 64; step++) {
    try { const info = await statfs(probe); return Number(info.bavail) * Number(info.bsize); }
    catch (error) { const parent = path.dirname(probe); if (parent === probe) throw error; probe = parent; }
  }
  throw new Error('No existing parent folder.');
}

async function writable(folder, {fsApi = fs} = {}) {
  const probe = path.join(folder, `.write-check-${randomBytes(6).toString('hex')}`);
  try { await fsApi.writeFile(probe, 'x', {flag: 'wx'}); await fsApi.rm(probe, {force: true}); return true; } catch { return false; }
}

/**
 * Validates one candidate folder. `context` is supplied by the main process, never by the renderer:
 *   other:          the other chosen folder (profile for the save folder and the reverse)
 *   current:        the folder that is live now (the move source); a candidate may not nest with it
 *   installFolders: the application install folders
 *   systemFolders:  operating system folders
 *   vaultFolders:   encrypted drive storage folders;  cacheFolders: cache folders
 *   mountedDrives:  drive letters of mounted encrypted drives, such as "M:"
 *   neededBytes:    bytes the move will copy
 * The first broken rule wins, so the reason shown is always one the person can act on.
 */
export async function validateFolder(candidate, context = {}, {platform = process.platform, fsApi = fs, statfs = fs.statfs, reserveBytes = 64 * 1024 * 1024} = {}) {
  const refuse = code => ({ok: false, code, message: refusalMessage(code)});
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 1024 || /[\x00-\x1f]/.test(candidate)) return refuse(REFUSAL.NOT_ABSOLUTE);
  const absolute = platform === 'win32' ? path.win32.isAbsolute(candidate) : path.isAbsolute(candidate);
  if (!absolute) return refuse(REFUSAL.NOT_ABSOLUTE);
  const target = path.resolve(candidate);
  if (path.parse(target).root === target) return refuse(REFUSAL.DRIVE_ROOT);
  for (const folder of context.systemFolders || []) if (folder && sameOrInside(folder, target, platform) || folder && isInside(target, folder, platform)) return refuse(REFUSAL.SYSTEM_FOLDER);
  for (const folder of context.installFolders || []) if (folder && (sameOrInside(folder, target, platform) || isInside(target, folder, platform))) return refuse(REFUSAL.INSTALL_FOLDER);
  const letter = /^[a-z]:/i.exec(target)?.[0]?.toLowerCase();
  if (letter && (context.mountedDrives || []).some(drive => String(drive).toLowerCase().startsWith(letter))) return refuse(REFUSAL.MOUNTED_DRIVE);
  for (const folder of context.vaultFolders || []) if (folder && (sameOrInside(folder, target, platform) || isInside(target, folder, platform))) return refuse(REFUSAL.VAULT_FOLDER);
  for (const folder of context.cacheFolders || []) if (folder && (sameOrInside(folder, target, platform) || isInside(target, folder, platform))) return refuse(REFUSAL.CACHE_FOLDER);
  if (context.other && (sameOrInside(context.other, target, platform) || isInside(target, context.other, platform))) return refuse(REFUSAL.OTHER_FOLDER);
  if (context.current && (isInside(context.current, target, platform) || isInside(target, context.current, platform))) return refuse(REFUSAL.SOURCE_FOLDER);
  // The target itself, then its existing parents, must not be links.
  let existing = null;
  try { existing = await fsApi.lstat(target); } catch (error) { if (error?.code !== 'ENOENT') return refuse(REFUSAL.NOT_A_FOLDER); }
  if (existing) {
    if (existing.isSymbolicLink()) return refuse(REFUSAL.LINKED);
    if (!existing.isDirectory()) return refuse(REFUSAL.NOT_A_FOLDER);
    if ((await fsApi.readdir(target)).length > 0 && context.requireEmpty !== false) return refuse(REFUSAL.NOT_EMPTY);
    if (!(await writable(target, {fsApi}))) return refuse(REFUSAL.NOT_WRITABLE);
  } else {
    // Creatable: the nearest existing parent must be a writable folder.
    let parent = path.dirname(target);
    for (let step = 0; step < 64; step++) {
      try { const info = await fsApi.lstat(parent); if (!info.isDirectory() || info.isSymbolicLink()) return refuse(REFUSAL.NOT_A_FOLDER); break; }
      catch (error) { if (error?.code !== 'ENOENT') return refuse(REFUSAL.NOT_A_FOLDER); const next = path.dirname(parent); if (next === parent) return refuse(REFUSAL.NOT_A_FOLDER); parent = next; }
    }
    if (!(await writable(parent, {fsApi}))) return refuse(REFUSAL.NOT_WRITABLE);
  }
  const needed = Math.max(0, Number(context.neededBytes) || 0);
  let free;
  try { free = await freeBytes(target, {statfs}); } catch { return refuse(REFUSAL.NOT_ENOUGH_SPACE); }
  if (free < needed + reserveBytes) return {...refuse(REFUSAL.NOT_ENOUGH_SPACE), freeBytes: free, neededBytes: needed};
  return {ok: true, path: target, freeBytes: free};
}
