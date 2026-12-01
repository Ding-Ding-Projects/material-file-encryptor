import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {withEntry, withoutEntry, hasEntry} from '../src/main/path-command/path-value.js';
import {parseRegQuery, createRegistryAdapter} from '../src/main/path-command/registry-adapter.js';
import {installPathCommand, removePathCommand} from '../src/main/path-command/install-path-command.js';
import {stableBinDirectory, launcherPath, launcherText, COMMAND_NAME} from '../src/main/path-command/launcher.js';
import {runSquirrelLifecycle} from '../src/main/squirrel-lifecycle.js';

/** In-memory stand-in for the user environment key. The real registry is never touched by these tests. */
function fakeRegistry(initial) {
  const state = {entry: initial ? {...initial} : null, writes: 0, broadcasts: 0};
  return {state, adapter: {allowedTypes: new Set(['REG_SZ', 'REG_EXPAND_SZ']), read: () => (state.entry ? {...state.entry, safe: /^[ -~]*$/.test(state.entry.value)} : null), write: (value, type) => { state.writes++; state.entry = {value, type}; }}, broadcast: () => { state.broadcasts++; }};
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
  assert.deepEqual(parseRegQuery(output), {type: 'REG_EXPAND_SZ', value: '%USERPROFILE%\\bin;C:\\x y', safe: true});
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

test('a PATH holding non-ASCII entries is refused, never rewritten, on install and on uninstall', () => {
  const raw = 'C:\\工具\\bin;C:\\café\\bin';
  const context = setup({value: raw, type: 'REG_EXPAND_SZ'});
  const installed = context.run();
  assert.equal(installed.ok, false); assert.equal(installed.reason, 'PATH_NOT_LOSSLESS');
  const removed = removePathCommand({adapter: context.registry.adapter, localAppData: context.localAppData, env: {LOCALAPPDATA: context.localAppData}});
  assert.equal(removed.ok, false); assert.equal(removed.reason, 'PATH_NOT_LOSSLESS');
  assert.equal(context.registry.state.writes, 0);
  assert.equal(context.registry.state.entry.value, raw);
});

test('a change made by someone else between the read and the write aborts the write', () => {
  const context = setup({value: 'C:\\a', type: 'REG_SZ'});
  const read = context.registry.adapter.read;
  let reads = 0;
  context.registry.adapter.read = () => { const value = read(); if (++reads === 1) context.registry.state.entry = {value: 'C:\\a;C:\\b', type: 'REG_SZ'}; return value; };
  const result = context.run();
  assert.equal(result.ok, false); assert.equal(result.reason, 'PATH_CHANGED');
  assert.equal(context.registry.state.writes, 0);
  assert.equal(context.registry.state.entry.value, 'C:\\a;C:\\b');
});

test('a write that does not read back as written is reported', () => {
  const context = setup({value: 'C:\\a', type: 'REG_SZ'});
  context.registry.adapter.write = (value, type) => { context.registry.state.writes++; context.registry.state.entry = {value: `${value};corrupt`, type}; };
  const result = context.run();
  assert.equal(result.ok, false); assert.equal(result.reason, 'PATH_VERIFY_FAILED');
});

test('the registry adapter marks a value safe only when it is printable ASCII, whatever code page reg.exe used', () => {
  const listing = value => `\r\nHKEY_CURRENT_USER\\Environment\r\n    TEMP    REG_EXPAND_SZ    %USERPROFILE%\\Temp\r\n    Path    REG_EXPAND_SZ    ${value}\r\n`;
  const fake = output => createRegistryAdapter({systemRoot: 'C:\\Windows', run: () => output});
  assert.equal(fake(listing('C:\\a;C:\\b')).read().safe, true);
  // reg.exe printed Chinese text in an OEM code page: decoded as latin1 it holds bytes outside printable ASCII.
  assert.equal(fake(listing('C:\\\xd6\xd0\xce\xc4')).read().safe, false);
  assert.equal(fake(listing('C:\\caf\xe9')).read().safe, false);
});

test('a missing Path value is detected from the key listing, without any language-dependent text', () => {
  const calls = [];
  const adapter = createRegistryAdapter({systemRoot: 'C:\\Windows', run: (...args) => { calls.push(args); return '\r\nHKEY_CURRENT_USER\\Environment\r\n    TEMP    REG_SZ    x\r\n'; }});
  assert.equal(adapter.read(), null);
  assert.deepEqual(calls[0][1], ['query', 'HKCU\\Environment']);
  assert.equal(calls[0][2].encoding, 'latin1');
  const failing = createRegistryAdapter({run: () => { throw Object.assign(new Error('localized failure text'), {status: 1}); }});
  assert.throws(() => failing.read());
});

test('the registry adapter refuses to write anything that is not printable ASCII or has an odd type', () => {
  let ran = 0;
  const adapter = createRegistryAdapter({run: () => { ran++; }});
  assert.throws(() => adapter.write('C:\\中文', 'REG_SZ'));
  assert.throws(() => adapter.write('C:\\a', 'REG_DWORD'));
  assert.equal(ran, 0);
});
