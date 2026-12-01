import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {withEntry, withoutEntry, hasEntry} from '../src/main/path-command/path-value.js';
import {parseRegQuery} from '../src/main/path-command/registry-adapter.js';
import {installPathCommand, removePathCommand} from '../src/main/path-command/install-path-command.js';
import {stableBinDirectory, launcherPath, launcherText, COMMAND_NAME} from '../src/main/path-command/launcher.js';
import {runSquirrelLifecycle} from '../src/main/squirrel-lifecycle.js';

/** In-memory stand-in for the user environment key. The real registry is never touched by these tests. */
function fakeRegistry(initial) {
  const state = {entry: initial ? {...initial} : null, writes: 0, broadcasts: 0};
  return {state, adapter: {allowedTypes: new Set(['REG_SZ', 'REG_EXPAND_SZ']), read: () => (state.entry ? {...state.entry} : null), write: (value, type) => { state.writes++; state.entry = {value, type}; }}, broadcast: () => { state.broadcasts++; }};
}
const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mfe-path-'));
const setup = (initial, extra = {}) => {
  const localAppData = scratch(); const registry = fakeRegistry(initial);
  return {localAppData, registry, bin: stableBinDirectory(localAppData), run: () => installPathCommand({adapter: registry.adapter, broadcast: registry.broadcast, localAppData, execPath: path.join(localAppData, 'MaterialFileEncryptor', 'app-1.0.0', 'MaterialFileEncryptor.exe'), env: {LOCALAPPDATA: localAppData}, ...extra})};
};

test('a long PATH gets our entry appended and every other segment is kept byte for byte', () => {
  const others = Array.from({length: 120}, (_, index) => `C:\\Program Files\\Tool ${index}\\bin`);
  const raw = [...others, '%USERPROFILE%\\bin', '', ' C:\\odd spacing '].join(';');
  const {registry, bin, run} = setup({value: raw, type: 'REG_EXPAND_SZ'});
  assert.ok(raw.length > 1024);
  assert.equal(run().ok, true);
  assert.equal(registry.state.entry.type, 'REG_EXPAND_SZ');
  assert.equal(registry.state.entry.value, `${raw};${bin}`);
  assert.equal(registry.state.broadcasts, 1);
});

test('a missing PATH is created as an expandable value', () => {
  const {registry, bin, run} = setup(null);
  assert.equal(run().ok, true);
  assert.deepEqual(registry.state.entry, {value: bin, type: 'REG_EXPAND_SZ'});
});

test('an unexpected registry type writes nothing at all', () => {
  const {registry, run} = setup({value: 'x', type: 'REG_MULTI_SZ'});
  const result = run();
  assert.equal(result.ok, false); assert.equal(result.reason, 'UNEXPECTED_PATH_TYPE');
  assert.equal(registry.state.writes, 0);
});

test('a failed registry read writes nothing and never throws', () => {
  const {registry, run} = setup({value: 'x', type: 'REG_SZ'});
  registry.adapter.read = () => { throw new Error('access denied'); };
  const result = run();
  assert.equal(result.ok, false); assert.equal(registry.state.writes, 0);
});

test('an update does not add a second entry, even when the stored entry uses an unexpanded variable', () => {
  const first = setup({value: 'C:\\a', type: 'REG_EXPAND_SZ'});
  first.run(); first.run();
  assert.equal(first.registry.state.writes, 1);
  const variable = setup({value: 'C:\\a;%LOCALAPPDATA%\\MaterialFileEncryptor\\bin\\', type: 'REG_EXPAND_SZ'});
  variable.registry.state.entry.value = variable.registry.state.entry.value;
  const result = variable.run();
  assert.equal(result.changed, false); assert.equal(variable.registry.state.writes, 0);
});

test('the launcher is rewritten for the new version while PATH keeps one entry', () => {
  const context = setup({value: 'C:\\a', type: 'REG_SZ'});
  context.run();
  installPathCommand({adapter: context.registry.adapter, localAppData: context.localAppData, execPath: path.join(context.localAppData, 'MaterialFileEncryptor', 'app-2.0.0', 'MaterialFileEncryptor.exe'), env: {LOCALAPPDATA: context.localAppData}});
  assert.match(fs.readFileSync(launcherPath(context.bin), 'utf8'), /app-2\.0\.0/);
  assert.equal(context.registry.state.entry.value.split(';').length, 2);
});

test('uninstall removes only our entry and our launcher, leaving unrelated entries identical', () => {
  const raw = 'C:\\keep one;%SystemRoot%\\system32;;C:\\keep two\\';
  const context = setup({value: raw, type: 'REG_EXPAND_SZ'});
  context.run();
  const result = removePathCommand({adapter: context.registry.adapter, broadcast: context.registry.broadcast, localAppData: context.localAppData, env: {LOCALAPPDATA: context.localAppData}});
  assert.equal(result.ok, true);
  assert.equal(context.registry.state.entry.value, raw);
  assert.equal(context.registry.state.entry.type, 'REG_EXPAND_SZ');
  assert.equal(fs.existsSync(launcherPath(context.bin)), false);
});

test('a launcher somebody else put there is neither overwritten nor removed', () => {
  const context = setup({value: 'C:\\a', type: 'REG_SZ'});
  fs.mkdirSync(context.bin, {recursive: true});
  fs.writeFileSync(launcherPath(context.bin), '@echo foreign\r\n');
  const result = context.run();
  assert.equal(result.ok, false); assert.equal(result.reason, 'FOREIGN_LAUNCHER');
  assert.equal(context.registry.state.writes, 0);
  removePathCommand({adapter: context.registry.adapter, localAppData: context.localAppData, env: {LOCALAPPDATA: context.localAppData}});
  assert.equal(fs.readFileSync(launcherPath(context.bin), 'utf8'), '@echo foreign\r\n');
});

test('another program that already owns the command name keeps working: ours goes last and the owner is reported', () => {
  const owner = 'C:\\Other Tools';
  const context = setup({value: owner, type: 'REG_SZ'}, {exists: file => file === path.win32.join(owner, `${COMMAND_NAME}.exe`)});
  const result = context.run();
  assert.equal(result.shadowedBy, owner);
  assert.ok(context.registry.state.entry.value.startsWith(`${owner};`));
});

test('a registry failure while writing is reported and never thrown', () => {
  const context = setup({value: 'C:\\a', type: 'REG_SZ'});
  context.registry.adapter.write = () => { throw new Error('boom'); };
  const result = context.run();
  assert.equal(result.ok, false); assert.equal(result.reason, 'PATH_UPDATE_FAILED');
});

test('reg.exe query output is parsed with its type and unexpanded value', () => {
  const output = '\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    %USERPROFILE%\\bin;C:\\x y\r\n\r\n';
  assert.deepEqual(parseRegQuery(output), {type: 'REG_EXPAND_SZ', value: '%USERPROFILE%\\bin;C:\\x y'});
  assert.equal(parseRegQuery('\r\nHKEY_CURRENT_USER\\Environment\r\n'), null);
});

test('path value helpers never reorder or expand other segments', () => {
  assert.equal(withEntry('a;b;', 'c', {}), 'a;b;c');
  assert.equal(withoutEntry('a;c;b', 'c', {}), 'a;b');
  assert.equal(withoutEntry('a;b', 'c', {}), null);
  assert.equal(hasEntry('a;C:/X/', 'c:\\x', {}), true);
});

test('Squirrel install and update add the command, uninstall removes it, and a PATH failure never fails the install', () => {
  const calls = [];
  const base = {platform: 'win32', packaged: false, execPath: 'C:\\L\\app-1\\App.exe', resourcesPath: 'C:\\r', userData: 'C:\\u', exit: () => {}, registerExplorer: () => {}, removeExplorer: () => {}, disableLogin: () => {}, nativeHostEvent: () => {}, spawn: () => ({once() {}, unref() {}}), setTimer: () => 0,
    addPathCommand: exec => calls.push(['add', exec]), removePathCommand: () => calls.push(['remove'])};
  runSquirrelLifecycle({...base, argv: ['x', '--squirrel-install']});
  runSquirrelLifecycle({...base, argv: ['x', '--squirrel-updated']});
  runSquirrelLifecycle({...base, argv: ['x', '--squirrel-uninstall']});
  assert.deepEqual(calls.map(call => call[0]), ['add', 'add', 'remove']);
  const outcome = runSquirrelLifecycle({...base, argv: ['x', '--squirrel-install'], addPathCommand: () => { throw new Error('no'); }});
  assert.equal(outcome.handled, true);
});

test('the launcher passes arguments and the exit code through a folder with spaces and non-English letters', {skip: process.platform !== 'win32'}, () => {
  const folder = path.join(scratch(), 'My App 資料 café');
  fs.mkdirSync(folder, {recursive: true});
  const target = path.join(folder, 'fake target.cmd');
  fs.writeFileSync(target, '@echo off\r\necho args=%1 %2\r\nexit /b 7\r\n');
  const bin = path.join(folder, 'bin');
  fs.mkdirSync(bin);
  const launcher = path.join(bin, 'mfe.cmd');
  fs.writeFileSync(launcher, launcherText(target), 'utf8');
  const result = spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `""${launcher}" first "second arg""`], {encoding: 'utf8', windowsVerbatimArguments: true});
  assert.equal(result.status, 7);
  assert.match(result.stdout, /args=first "second arg"/);
});
