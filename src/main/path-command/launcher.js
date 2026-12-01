import fs from 'node:fs';
import path from 'node:path';

/** Marker line of every launcher this application writes; a launcher without it belongs to somebody else. */
export const LAUNCHER_MARKER = ':: material-file-encryptor launcher';
export const COMMAND_NAME = 'mfe';

/** The stable per-user folder that holds the launcher. It never contains a version number. */
export function stableBinDirectory(localAppData) { return path.win32.join(localAppData, 'MaterialFileEncryptor', 'bin'); }

/** Batch text that forwards every argument and returns the program's own exit code. Restores the console code page. */
export function launcherText(target) {
  if (/[\r\n"%]/.test(target)) throw new Error('The launcher target contains a character that cannot be written safely.');
  return [
    '@echo off', LAUNCHER_MARKER,
    'setlocal EnableExtensions',
    'for /f "tokens=2 delims=:." %%a in (\'chcp\') do set "MFE_CP=%%a"',
    '>nul chcp 65001',
    `call "${target}" %*`,
    'set "MFE_EXIT=%ERRORLEVEL%"',
    '>nul chcp %MFE_CP%',
    'exit /b %MFE_EXIT%', ''
  ].join('\r\n');
}

export const launcherPath = binDirectory => path.win32.join(binDirectory, `${COMMAND_NAME}.cmd`);

const isOurs = (file, fsApi) => { try { return fsApi.readFileSync(file, 'utf8').split(/\r?\n/).slice(0, 3).includes(LAUNCHER_MARKER); } catch { return false; } };

/** Writes (or refreshes) our launcher. Refuses to overwrite a file that is not ours. */
export function writeLauncher({binDirectory, target, fsApi = fs}) {
  const file = launcherPath(binDirectory);
  if (fsApi.existsSync(file) && !isOurs(file, fsApi)) return {written: false, reason: 'FOREIGN_LAUNCHER', file};
  fsApi.mkdirSync(binDirectory, {recursive: true});
  const temporary = `${file}.${process.pid}.tmp`;
  fsApi.writeFileSync(temporary, launcherText(target), 'utf8');
  fsApi.renameSync(temporary, file);
  return {written: true, file};
}

/** Removes our launcher and, when that leaves the stable folder empty, the folder. Never touches a foreign file. */
export function removeLauncher({binDirectory, fsApi = fs}) {
  const file = launcherPath(binDirectory);
  let removed = false;
  if (fsApi.existsSync(file) && isOurs(file, fsApi)) { fsApi.rmSync(file, {force: true}); removed = true; }
  try { if (fsApi.readdirSync(binDirectory).length === 0) fsApi.rmdirSync(binDirectory); } catch { /* the folder is gone or not empty */ }
  return {removed, file};
}
