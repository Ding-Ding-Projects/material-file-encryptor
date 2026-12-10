import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';

const DRIVE_ID = /^[a-f0-9]{16}$/;
const REPOSITORY = /^[a-z0-9][a-z0-9_-]{1,38}\/[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*$/;
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const VAULT_ID = /^(?:[a-f0-9]{32}|[a-f0-9]{64})$/;
const RESTORE_RECEIPT = 'restore-source.json';
const inside = (parent, child) => { const rel = path.relative(parent, child); return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel); };

/** Restricts a folder to the signed-in account on Windows. Returns whether the restriction was applied. */
export function restrictToOwner(directory, { platform = process.platform, run = execFile, user = process.env.USERNAME, domain = process.env.USERDOMAIN, systemRoot = process.env.SystemRoot || 'C:\\Windows' } = {}) {
  if (platform !== 'win32') return fs.chmod(directory, 0o700).then(() => true, () => false);
  if (typeof user !== 'string' || !/^[^\\/:*?"<>|\x00-\x1f]{1,128}$/.test(user)) return Promise.resolve(false);
  const account = typeof domain === 'string' && /^[^\\/:*?"<>|\x00-\x1f]{1,128}$/.test(domain) ? `${domain}\\${user}` : user;
  return new Promise(resolve => {
    run(path.join(systemRoot, 'System32', 'icacls.exe'), [directory, '/inheritance:r', '/grant:r', `${account}:(OI)(CI)F`, '/grant:r', '*S-1-5-18:(OI)(CI)F'],
      { windowsHide: true, timeout: 15000 }, error => resolve(!error));
  });
}

/**
 * Automatic per-drive folders below the application's own data area. Nothing here is chosen by the
 * renderer: every drive gets <root>/<drive id>/storage and <root>/<drive id>/cache, created fresh,
 * never reused, never behind a link and readable only by the account where the platform allows it.
 */
export function createDriveLocations({ root, validate = async () => {}, restrict = restrictToOwner, newId = () => randomUUID().replaceAll('-', '').slice(0, 16) } = {}) {
  if (typeof root !== 'function' && (typeof root !== 'string' || !path.isAbsolute(root))) throw Error('The drive folders need an absolute application data folder.');
  const base = () => path.resolve(typeof root === 'function' ? root() : root);
  async function plainDirectory(directory) {
    const stat = await fs.lstat(directory);
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw Error('Linked or missing drive folders are not supported.');
    if (path.resolve(await fs.realpath(directory)).toLowerCase() !== path.resolve(directory).toLowerCase()) throw Error('Linked drive folders are not supported.');
  }
  async function receiptFor(directory, driveId) {
    const filename = path.join(directory, RESTORE_RECEIPT);
    let handle;
    try { handle = await fs.open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW || 0)); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    let receipt;
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size > 4096 || stat.nlink > 1) return null;
      receipt = JSON.parse(await handle.readFile('utf8'));
    } catch { return null; }
    finally { await handle.close(); }
    const keys = ['version', 'driveId', 'repository', 'digest', 'vaultId', 'driveName', 'visibility', 'ownerOnly', 'completedAt'];
    if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt) || Object.keys(receipt).length !== keys.length || keys.some(key => !Object.hasOwn(receipt, key)) ||
        receipt.version !== 1 || receipt.driveId !== driveId || !REPOSITORY.test(receipt.repository) || !DIGEST.test(receipt.digest) || !VAULT_ID.test(receipt.vaultId) ||
        !(receipt.driveName === null || typeof receipt.driveName === 'string' && receipt.driveName.length <= 64) || !['public', 'private'].includes(receipt.visibility) ||
        typeof receipt.ownerOnly !== 'boolean' || typeof receipt.completedAt !== 'string' || !Number.isFinite(Date.parse(receipt.completedAt))) return null;
    return receipt;
  }
  return {
    get root() { return base(); },
    /** Creates the folders for one new drive. Throws before returning if any rule is broken. */
    async allocate({ withStorage = true } = {}) {
      const parent = base();
      await fs.mkdir(parent, { recursive: true, mode: 0o700 });
      await plainDirectory(parent);
      for (let attempt = 0; attempt < 5; attempt++) {
        const driveId = newId();
        if (!DRIVE_ID.test(driveId)) throw Error('Invalid drive folder id.');
        const directory = path.join(parent, driveId);
        try { await fs.mkdir(directory, { mode: 0o700 }); }
        catch (error) { if (error.code === 'EEXIST') continue; throw error; }
        const storageDir = path.join(directory, 'storage'), cacheDir = path.join(directory, 'cache');
        try {
          if (withStorage) await fs.mkdir(storageDir, { mode: 0o700 }); await fs.mkdir(cacheDir, { mode: 0o700 });
          const ownerOnly = await restrict(directory);
          for (const folder of withStorage ? [directory, storageDir, cacheDir] : [directory, cacheDir]) { await plainDirectory(folder); if (!inside(parent, folder)) throw Error('Drive folders must stay inside the application data area.'); }
          if (withStorage) await validate(storageDir); await validate(cacheDir);
          return { driveId, directory, storageDir, cacheDir, ownerOnly };
        } catch (error) { await fs.rm(directory, { recursive: true, force: true }).catch(() => {}); throw error; }
      }
      throw Error('A free drive folder could not be created.');
    },
    /** Removes the folders of a drive that was never filled. A folder that holds anything is kept. */
    async discardEmpty(driveId) {
      if (!DRIVE_ID.test(String(driveId))) throw Error('Invalid drive folder id.');
      const directory = path.join(base(), driveId);
      const storage = path.join(directory, 'storage'), cache = path.join(directory, 'cache');
      for (const folder of [storage, cache]) { try { if ((await fs.readdir(folder)).length) return false; } catch (error) { if (error.code !== 'ENOENT') throw error; } }
      for (const folder of [storage, cache, directory]) await fs.rmdir(folder).catch(error => { if (error.code !== 'ENOENT') throw error; });
      return true;
    },
    /** Returns only complete automatic restores with a validated, owner-local receipt. */
    async findRestoredSnapshots(repository, digest) {
      if (!REPOSITORY.test(repository) || !DIGEST.test(digest)) return [];
      const parent = base();
      let root;
      try { root = await fs.opendir(parent); } catch (error) { if (error.code === 'ENOENT') return []; throw error; }
      const found = [];
      for await (const entry of root) {
        if (!entry.isDirectory() || !DRIVE_ID.test(entry.name)) continue;
        const driveId = entry.name, directory = path.join(parent, driveId);
        try {
          await plainDirectory(parent); await plainDirectory(directory);
          if (!inside(parent, directory)) continue;
          const receipt = await receiptFor(directory, driveId);
          if (!receipt || receipt.repository !== repository || receipt.digest !== digest) continue;
          const storageDir = path.join(directory, 'storage'), cacheDir = path.join(directory, 'cache');
          await plainDirectory(storageDir); await plainDirectory(cacheDir);
          if (!inside(parent, storageDir) || !inside(parent, cacheDir)) continue;
          await validate(storageDir); await validate(cacheDir);
          found.push({ allocation: { driveId, directory, storageDir, cacheDir, ownerOnly: receipt.ownerOnly }, receipt });
        } catch { /* A missing, linked, malformed, or no-longer-safe copy is never reused. */ }
      }
      return found.sort((a, b) => Date.parse(b.receipt.completedAt) - Date.parse(a.receipt.completedAt));
    },
    /** Persists the source identity only after the complete snapshot has been written and verified. */
    async markRestored(allocation, { repository, digest, vaultId, driveName = null, visibility = 'private' } = {}) {
      if (!allocation || !DRIVE_ID.test(String(allocation.driveId)) || !REPOSITORY.test(repository ?? '') || !DIGEST.test(digest ?? '') ||
          !VAULT_ID.test(vaultId ?? '') || !(driveName === null || typeof driveName === 'string' && driveName.length <= 64) || !['public', 'private'].includes(visibility))
        throw Error('Invalid completed restore receipt.');
      const parent = base(), directory = path.resolve(allocation.directory);
      if (path.dirname(directory) !== parent || path.basename(directory) !== allocation.driveId) throw Error('The completed restore folder is outside application storage.');
      await plainDirectory(parent); await plainDirectory(directory);
      const receipt = { version: 1, driveId: allocation.driveId, repository, digest, vaultId, driveName, visibility, ownerOnly: allocation.ownerOnly === true, completedAt: new Date().toISOString() };
      const temporary = path.join(directory, `.restore-source-${randomUUID()}.tmp`), destination = path.join(directory, RESTORE_RECEIPT);
      const handle = await fs.open(temporary, 'wx', 0o600);
      try { await handle.writeFile(JSON.stringify(receipt)); await handle.sync(); }
      finally { await handle.close(); }
      try { await fs.link(temporary, destination); }
      finally { await fs.unlink(temporary).catch(() => {}); }
      return receipt;
    },
    /** True when a path lies inside this drive folder area. */
    owns(candidate) { return typeof candidate === 'string' && path.isAbsolute(candidate) && inside(base(), path.resolve(candidate)); },
  };
}
