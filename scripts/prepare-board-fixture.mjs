// Creates real, disposable encrypted drives that hold the data the design boards show, for packaged-app parity captures.
//
// Usage: node scripts/prepare-board-fixture.mjs prepare --app out/material-file-encryptor-win32-x64 [--root <folder>]
//        node scripts/prepare-board-fixture.mjs forget --root <folder>
//
// `prepare` uses the packaged native host to create three drives (E: Personal vault, F: Work archive, G: Family photos)
// under a new folder in Documents, writes the board's files into E: while it is mounted, keeps the board's offline files
// on this PC, locks every drive, and writes an isolated verification profile that lists all three. No drive gets a saved
// credential here; a capture may tick Unlock automatically on E:, so `forget` removes E:'s credential and deletes the folder.
// Passwords are random test values, never printed; they are kept in test-passwords.json inside the disposable folder
// (owner-only) so a capture can type them into the real unlock form, and they are deleted with the folder. Nothing outside the new folder and the credential the
// host saves for E: is changed.
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {NativeClient} from '../src/main/native-client.js';

const args = process.argv.slice(2);
const option = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
const MiB = 1048576;

/** The drives and files the boards show. Sizes are decimal bytes, as the board prints them. */
export const BOARD_DRIVES = [
  {letter: 'E:', name: 'Personal vault', unlocked: true, files: [
    {path: 'Holiday 2026.mp4', size: 812e6, offline: true},
    {path: 'Tax return.pdf', size: 2.4e6, offline: true},
    ...Array.from({length: 38}, (_, i) => ({path: `Recipes/Recipe ${String(i + 1).padStart(2, '0')}.md`, size: Math.round(146e6 / 38), offline: false})),
    {path: 'Wedding album.zip', size: 1.6e9, offline: false},
    {path: 'Notes.md', size: 12e3, offline: true},
    {path: 'Budget.xlsx', size: 88e3, offline: false},
    {path: 'Passport scan.png', size: 3.1e6, offline: true}
  ]},
  {letter: 'F:', name: 'Work archive', unlocked: false, files: []},
  {letter: 'G:', name: 'Family photos', unlocked: false, files: []}
];

const documentsFolder = () => execFileSync('powershell.exe', ['-NoProfile', '-Command', "[Environment]::GetFolderPath('MyDocuments')"], {encoding: 'utf8', windowsHide: true}).trim();

async function writeSized(file, size) {
  const folder = path.dirname(file);
  if (path.parse(folder).root !== folder) await fs.mkdir(folder, {recursive: true});
  const handle = await fs.open(file, 'w');
  try {
    const chunk = randomBytes(4 * MiB);
    for (let written = 0; written < size;) {
      const length = Math.min(chunk.length, size - written);
      await handle.write(chunk, 0, length, written);
      written += length;
    }
  } finally { await handle.close(); }
}

async function stop(client) {
  const child = client.child;
  if (!child) return;
  const exited = new Promise(resolve => child.once('exit', resolve));
  client.dispose();
  await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 15000))]);
}

async function prepare() {
  const app = path.resolve(option('--app') ?? 'out/material-file-encryptor-win32-x64');
  const host = path.join(app, 'resources', 'native', 'MaterialFileEncryptor.Host.exe');
  await fs.access(host);
  const root = option('--root') ? path.resolve(option('--root')) : await fs.mkdtemp(path.join(documentsFolder(), 'MaterialFileEncryptor-BoardParity-'));
  const profile = path.join(root, 'profile');
  await fs.mkdir(profile, {recursive: true});
  const record = {version: 1, root, profile, drives: []};
  const testPasswords = {};
  for (const drive of BOARD_DRIVES) {
    const slug = drive.letter[0].toLowerCase();
    const storageDir = path.join(root, slug, 'storage'), cacheDir = path.join(root, slug, 'cache');
    await fs.mkdir(storageDir, {recursive: true}); await fs.mkdir(cacheDir, {recursive: true});
    const client = new NativeClient(host);
    // 21 random characters: the same length as the password the boards show, so the masked field matches.
    let password = randomBytes(16).toString('base64url').slice(0, 21);
    try {
      const status = await client.request('status');
      if (!status.driver?.available) throw new Error('WinFsp is required for real board drives.');
      if (!status.availableDriveLetters.includes(drive.letter)) throw new Error(`${drive.letter} is in use on this computer.`);
      await client.request('create', {storageDir, cacheDir, driveLetter: drive.letter, driveName: drive.name, transport: 'folder', password, partSizeBytes: 80 * MiB, autoUnlock: false});
      testPasswords[drive.letter] = password;
      password = undefined;
      if (drive.files.length) {
        const mounted = await client.request('status');
        if (!mounted.mounted) await client.request('mount', {});
        for (const file of drive.files) await writeSized(path.join(drive.letter + '\\', file.path), file.size);
        for (const file of drive.files.filter(file => file.offline)) await client.request('keepOffline', {path: file.path});
      }
      // Explorer briefly opens a freshly mounted drive by itself; wait for it to let go instead of forcing the lock.
      let locked;
      for (let attempt = 1; ; attempt++) {
        try { locked = await client.request('lock'); break; }
        catch (error) {
          if (!/still has the drive open/.test(error.message)) throw error;
          // A drive list such as This PC keeps reading a test drive; after waiting, Force lock releases only this drive.
          if (attempt >= 10) { locked = await client.request('forceLock'); break; }
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
      }
      if (!locked.locked) throw new Error(`${drive.letter} did not lock.`);
    } finally { password = undefined; await stop(client); }
    record.drives.push({letter: drive.letter, name: drive.name, storageDir, cacheDir, savedCredential: drive.unlocked});
  }
  const [primary, ...secondary] = record.drives;
  const entry = drive => ({storageDir: drive.storageDir, cacheDir: drive.cacheDir, driveLetter: drive.letter, driveName: drive.name, transport: 'folder'});
  await fs.writeFile(path.join(profile, 'preferences.json'), JSON.stringify({...entry(primary), startup: false, autoUnlock: false, historyRetentionDays: null}), {flag: 'wx'});
  await fs.writeFile(path.join(profile, 'vault-sessions.json'), JSON.stringify({schemaVersion: 1, sessions: secondary.map(drive => ({...entry(drive), autoUnlock: false}))}), {flag: 'wx'});
  await fs.writeFile(path.join(root, 'test-passwords.json'), JSON.stringify(testPasswords), {flag: 'wx', mode: 0o600});
  await fs.writeFile(path.join(root, 'board-fixture.json'), JSON.stringify(record, null, 1) + '\n');
  console.log(JSON.stringify({root, profile}));
}

async function forget() {
  const root = path.resolve(option('--root'));
  if (!/^MaterialFileEncryptor-BoardParity-/.test(path.basename(root))) throw new Error('Refusing to remove a folder this script did not create.');
  // An interrupted run has no record yet; its E: drive may still hold a saved credential.
  let record;
  try { record = JSON.parse(await fs.readFile(path.join(root, 'board-fixture.json'), 'utf8')); }
  catch { record = {root, drives: [{letter: 'E:', storageDir: path.join(root, 'e', 'storage'), cacheDir: path.join(root, 'e', 'cache'), savedCredential: true}]}; }
  if (path.resolve(record.root) !== root) throw new Error('Refusing to remove a folder this script did not create.');
  const app = path.resolve(option('--app') ?? 'out/material-file-encryptor-win32-x64');
  for (const drive of record.drives.filter(drive => drive.savedCredential)) {
    const client = new NativeClient(path.join(app, 'resources', 'native', 'MaterialFileEncryptor.Host.exe'));
    try { await client.request('forgetSavedCredential', {storageDir: drive.storageDir, cacheDir: drive.cacheDir}); }
    catch (error) { console.log(`No saved credential removed for ${drive.letter}: ${error.message}`); }
    finally { await stop(client); }
  }
  await fs.rm(root, {recursive: true, force: true});
  console.log(`Removed ${root}.`);
}

if (args[0] === 'prepare') await prepare();
else if (args[0] === 'forget') await forget();
else throw new Error('Use prepare or forget.');
