import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePathProof, collectPathProof } from '../src/main/path-command/installed-proof.js';
import { launcherText, stableBinDirectory } from '../src/main/path-command/launcher.js';
import { installPathCommand, removePathCommand } from '../src/main/path-command/install-path-command.js';
import { pathStatusModel, mountPathStatus } from '../src/renderer/features/installation/path-status.js';
import { fakeDocument } from './batch-i-fake-dom.js';

const LOCAL = 'C:\\Users\\Ana\\AppData\\Local';
const BIN = stableBinDirectory(LOCAL);
const ENV = { LOCALAPPDATA: LOCAL, USERPROFILE: 'C:\\Users\\Ana' };
const OTHERS = '%USERPROFILE%\\bin;C:\\Tools;;C:\\Program Files\\Git\\cmd';
const LAUNCHER = launcherText('C:\\Users\\Ana\\AppData\\Local\\MaterialFileEncryptor\\app-1.0.0\\MaterialFileEncryptor.exe');

// A scratch registry and file system, so install, update and uninstall run their real code end to end.
function scratch(initial) {
  let stored = initial === null ? null : { value: initial, type: 'REG_EXPAND_SZ', safe: true };
  const files = new Map();
  const adapter = { allowedTypes: new Set(['REG_SZ', 'REG_EXPAND_SZ']), read: () => stored && { ...stored }, write: (value, type) => { stored = { value, type, safe: true }; } };
  const fsApi = { mkdirSync() {}, writeFileSync: (file, text) => files.set(file, String(text)), readFileSync: file => { if (!files.has(file)) { const error = new Error('ENOENT'); error.code = 'ENOENT'; throw error; } return files.get(file); }, existsSync: file => files.has(file), rmSync: file => files.delete(file), unlinkSync: file => files.delete(file), renameSync: (a, b) => { files.set(b, files.get(a)); files.delete(a); }, lstatSync: file => { if (!files.has(file)) { const error = new Error('ENOENT'); error.code = 'ENOENT'; throw error; } return { isFile: () => true, isSymbolicLink: () => false }; } };
  return { adapter, fsApi, files, get value() { return stored?.value ?? ''; } };
}
const launcherOf = box => [...box.files.entries()].find(([name]) => name.endsWith('mfe.cmd'))?.[1] ?? null;

test('install, update and uninstall against a scratch registry give passing proof, with other entries untouched', () => {
  const box = scratch(OTHERS);
  const exe = 'C:\\Users\\Ana\\AppData\\Local\\MaterialFileEncryptor\\app-1.0.0\\MaterialFileEncryptor.exe';
  const installed = installPathCommand({ adapter: box.adapter, localAppData: LOCAL, execPath: exe, env: ENV, fsApi: box.fsApi });
  assert.equal(installed.ok, true, JSON.stringify(installed));
  const afterInstall = evaluatePathProof({ phase: 'install', pathValue: box.value, before: OTHERS, localAppData: LOCAL, env: ENV, launcherText: launcherOf(box), run: { status: 0 } });
  assert.equal(afterInstall.verdict, 'passed', JSON.stringify(afterInstall.checks));
  installPathCommand({ adapter: box.adapter, localAppData: LOCAL, execPath: exe.replace('1.0.0', '1.1.0'), env: ENV, fsApi: box.fsApi });
  const afterUpdate = evaluatePathProof({ phase: 'update', pathValue: box.value, before: OTHERS, localAppData: LOCAL, env: ENV, launcherText: launcherOf(box), run: { status: 0 } });
  assert.equal(afterUpdate.checks.find(check => check.id === 'single-entry').pass, true, 'an update never adds a second entry');
  removePathCommand({ adapter: box.adapter, localAppData: LOCAL, env: ENV, fsApi: box.fsApi });
  assert.equal(box.value, OTHERS, 'uninstall restores the other entries exactly');
  const afterUninstall = evaluatePathProof({ phase: 'uninstall', pathValue: box.value, before: OTHERS, localAppData: LOCAL, env: ENV, launcherText: launcherOf(box), run: { status: 9009 } });
  assert.equal(afterUninstall.verdict, 'passed', JSON.stringify(afterUninstall.checks));
});

test('a duplicate entry, a foreign launcher, a failed run or a changed neighbour each fail the proof', () => {
  const dup = evaluatePathProof({ phase: 'update', pathValue: `${OTHERS};${BIN};%LOCALAPPDATA%\\MaterialFileEncryptor\\bin`, localAppData: LOCAL, env: ENV, launcherText: LAUNCHER, run: { status: 0 } });
  assert.equal(dup.checks.find(check => check.id === 'single-entry').pass, false); assert.equal(dup.verdict, 'failed');
  assert.equal(evaluatePathProof({ phase: 'install', pathValue: `${OTHERS};${BIN}`, localAppData: LOCAL, env: ENV, launcherText: '@echo off\r\nsomeone else', run: { status: 0 } }).verdict, 'failed');
  assert.equal(evaluatePathProof({ phase: 'install', pathValue: `${OTHERS};${BIN}`, localAppData: LOCAL, env: ENV, launcherText: LAUNCHER, run: { status: 1 } }).verdict, 'failed');
  assert.equal(evaluatePathProof({ phase: 'install', pathValue: `C:\\Tools;${BIN}`, before: OTHERS, localAppData: LOCAL, env: ENV, launcherText: LAUNCHER, run: { status: 0 } }).verdict, 'failed');
  assert.equal(evaluatePathProof({ phase: 'install', pathValue: `${BIN};${OTHERS}`, localAppData: LOCAL, env: ENV, launcherText: LAUNCHER, run: { status: 0 } }).checks.find(check => check.id === 'entry-last').pass, false);
  assert.equal(evaluatePathProof({ phase: 'install', pathValue: `${OTHERS};${BIN}`, localAppData: LOCAL, env: ENV, launcherText: LAUNCHER }).verdict, 'incomplete', 'a command that was not run is never counted as passing');
  assert.throws(() => evaluatePathProof({ phase: 'repair', pathValue: '' }));
});

test('collecting proof off Windows says it is unavailable instead of guessing', () => {
  if (process.platform === 'win32') return;
  assert.deepEqual(collectPathProof({ phase: 'install', adapter: {}, fsApi: {} }).reason, 'WINDOWS_REQUIRED');
});

test('the Settings card shows the verdict and every check, in Cantonese too', async () => {
  assert.equal(pathStatusModel(null).verdict, 'unavailable'); assert.equal(pathStatusModel({ reason: 'PORTABLE' }).verdict, 'portable');
  const doc = fakeDocument(), host = doc.createElement('div');
  const proof = evaluatePathProof({ phase: 'install', pathValue: `${OTHERS};${BIN}`, localAppData: LOCAL, env: ENV, launcherText: LAUNCHER, run: { status: 0 } });
  const card = mountPathStatus(host, { getProof: async () => proof, language: 'yue' });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(host.text, /新開嘅終端機用得到/); assert.match(host.text, /一個 PATH 項目/); assert.match(host.text, /MaterialFileEncryptor\\bin/);
  card.destroy(); assert.equal(host.children.length, 0);
});
