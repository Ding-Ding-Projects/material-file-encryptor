import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {validateFolder, REFUSAL} from '../src/main/data-folders/folder-rules.js';
import {copyAndVerify, removeVerifiedSource, measureFolder} from '../src/main/data-folders/mover.js';
import {createBootstrapStore, resolveProfileFolder} from '../src/main/data-folders/bootstrap.js';
import {createDataFolderService} from '../src/main/data-folders/service.js';
import {createGitRunner, ensureRepository, recordSettledChange, createSettledRecorder, mergeIgnore, PROFILE_IGNORE, IGNORE_BEGIN} from '../src/main/data-folders/profile-history.js';
import {validateDataFolderRequest, DATA_FOLDER_METHODS} from '../src/main/data-folders/ipc.js';

const scratch = () => fs.mkdtemp(path.join(os.tmpdir(), 'mfe-folders-'));
const write = async (file, text = 'x') => { await fs.mkdir(path.dirname(file), {recursive: true}); await fs.writeFile(file, text); };
const plenty = async () => ({bavail: 1e9, bsize: 4096});
const gitAvailable = spawnSync('git', ['--version']).status === 0;

async function profileWith(files) {
  const root = await scratch();
  const source = path.join(root, 'old');
  for (const [name, text] of Object.entries(files)) await write(path.join(source, name), text);
  return {root, source, destination: path.join(root, 'new')};
}

test('validation refuses every rule with its own code and accepts a creatable writable folder', async () => {
  const root = await scratch();
  const context = {installFolders: [path.join(root, 'install')], systemFolders: [path.join(root, 'system')], vaultFolders: [path.join(root, 'vault')], cacheFolders: [path.join(root, 'cache')], mountedDrives: ['Q:'], other: path.join(root, 'other'), current: path.join(root, 'current')};
  const code = async candidate => (await validateFolder(candidate, context, {statfs: plenty})).code;
  assert.equal(await code('relative\\folder'), REFUSAL.NOT_ABSOLUTE);
  assert.equal(await code(path.parse(root).root), REFUSAL.DRIVE_ROOT);
  assert.equal(await code(path.join(root, 'system', 'a')), REFUSAL.SYSTEM_FOLDER);
  assert.equal(await code(path.join(root, 'install', 'a')), REFUSAL.INSTALL_FOLDER);
  assert.equal(await code(path.join(root, 'vault', 'storage')), REFUSAL.VAULT_FOLDER);
  assert.equal(await code(path.join(root, 'cache', 'x')), REFUSAL.CACHE_FOLDER);
  assert.equal(await code('Q:\\anything'), REFUSAL.MOUNTED_DRIVE);
  assert.equal(await code(path.join(root, 'other', 'inside')), REFUSAL.OTHER_FOLDER);
  assert.equal(await code(path.join(root, 'current', 'inside')), REFUSAL.SOURCE_FOLDER);
  await write(path.join(root, 'full', 'a.txt'));
  assert.equal(await code(path.join(root, 'full')), REFUSAL.NOT_EMPTY);
  assert.equal(await code(path.join(root, 'full', 'a.txt')), REFUSAL.NOT_A_FOLDER);
  const ok = await validateFolder(path.join(root, 'fresh', 'deeper'), context, {statfs: plenty});
  assert.equal(ok.ok, true);
});

test('validation refuses a folder that cannot be written, is linked, or lacks free space', async () => {
  const root = await scratch();
  const folder = path.join(root, 'ro'); await fs.mkdir(folder);
  const unwritable = {...fs, writeFile: async () => { throw new Error('denied'); }};
  assert.equal((await validateFolder(folder, {}, {fsApi: unwritable, statfs: plenty})).code, REFUSAL.NOT_WRITABLE);
  const linked = {...fs, lstat: async () => ({isSymbolicLink: () => true, isDirectory: () => true})};
  assert.equal((await validateFolder(path.join(root, 'link'), {}, {fsApi: linked, statfs: plenty})).code, REFUSAL.LINKED);
  const tight = await validateFolder(path.join(root, 'tight'), {neededBytes: 10 * 1024 * 1024 * 1024}, {statfs: async () => ({bavail: 1000, bsize: 4096})});
  assert.equal(tight.code, REFUSAL.NOT_ENOUGH_SPACE);
});

test('a copy is verified file by file and the source is left untouched', async () => {
  const {source, destination} = await profileWith({'a.json': '{"a":1}', 'sub/b.bin': 'bbbb', 'sub/deeper/c.txt': 'c'});
  const progress = [];
  const result = await copyAndVerify({from: source, to: destination, onProgress: item => progress.push(item.files)});
  assert.equal(result.files, 3);
  assert.deepEqual(progress, [1, 2, 3]);
  assert.equal(await fs.readFile(path.join(destination, 'sub', 'deeper', 'c.txt'), 'utf8'), 'c');
  assert.equal(await fs.readFile(path.join(source, 'a.json'), 'utf8'), '{"a":1}');
});

test('an interrupted copy rolls back what it created and keeps the old folder complete', async () => {
  const {source, destination} = await profileWith({'a.txt': '1', 'b.txt': '2', 'c.txt': '3'});
  let copies = 0;
  const flaky = {...fs, copyFile: async (...args) => { if (++copies === 3) throw Object.assign(new Error('disk gone'), {code: 'EIO'}); return fs.copyFile(...args); }};
  await assert.rejects(copyAndVerify({from: source, to: destination, fsApi: flaky}), error => error.code === 'COPY_FAILED');
  assert.equal(existsSync(destination), false, 'the destination this run created is removed again');
  assert.deepEqual((await fs.readdir(source)).sort(), ['a.txt', 'b.txt', 'c.txt']);
});

test('a copy that does not verify is refused and rolled back', async () => {
  const {source, destination} = await profileWith({'a.txt': 'same'});
  let call = 0;
  await assert.rejects(copyAndVerify({from: source, to: destination, hash: async () => `hash-${++call}`}), error => error.code === 'VERIFY_FAILED');
  assert.equal(existsSync(destination), false);
  assert.equal(await fs.readFile(path.join(source, 'a.txt'), 'utf8'), 'same');
});

test('a destination that is not empty, or nested with the source, is refused before anything is copied', async () => {
  const {source, destination} = await profileWith({'a.txt': '1'});
  await write(path.join(destination, 'keep.txt'), 'mine');
  await assert.rejects(copyAndVerify({from: source, to: destination}), error => error.code === 'NOT_EMPTY');
  assert.equal(await fs.readFile(path.join(destination, 'keep.txt'), 'utf8'), 'mine');
  await assert.rejects(copyAndVerify({from: source, to: path.join(source, 'inside')}), error => error.code === 'NESTED');
});

test('the old folder is removed only after the new one is verified to hold everything', async () => {
  const {source, destination} = await profileWith({'a.txt': '1', 'sub/b.txt': '2'});
  await copyAndVerify({from: source, to: destination});
  await fs.rm(path.join(destination, 'sub', 'b.txt'));
  await assert.rejects(removeVerifiedSource({source, kept: destination}), error => error.code === 'VERIFY_FAILED');
  assert.equal(existsSync(source), true, 'nothing was deleted');
  await write(path.join(destination, 'sub', 'b.txt'), 'changed since the move');
  await removeVerifiedSource({source, kept: destination});
  assert.equal(existsSync(source), false);
  assert.equal(existsSync(destination), true);
  await assert.rejects(removeVerifiedSource({source: destination, kept: path.join(destination, 'x')}), error => error.code === 'NESTED');
});

test('measureFolder counts files and bytes, and refuses a folder that holds a link', async () => {
  const {source} = await profileWith({'a.txt': '12', 'sub/b.txt': '345'});
  assert.deepEqual(await measureFolder(source), {files: 2, bytes: 5});
  const withLink = {...fs, readdir: async (...args) => (await fs.readdir(...args)).map(entry => ({name: entry.name, isSymbolicLink: () => true, isDirectory: () => false, isFile: () => false}))};
  await assert.rejects(measureFolder(source, {fsApi: withLink}), error => error.code === 'LINKED');
});

async function startup(root, state = {}) {
  const store = createBootstrapStore({folder: path.join(root, 'bootstrap')});
  const defaultFolder = path.join(root, 'default');
  await fs.mkdir(defaultFolder, {recursive: true});
  await write(path.join(defaultFolder, 'preferences.json'), '{"ok":true}');
  await store.write({...(await store.read()), ...state});
  return {store, defaultFolder};
}

test('a pending profile move is applied at start: copied, verified, switched, old folder kept and offered', async () => {
  const root = await scratch();
  const target = path.join(root, 'chosen');
  const {store, defaultFolder} = await startup(root, {pending: {to: target, mode: 'move', from: null, requestedAt: 1}});
  const result = await resolveProfileFolder({store, defaultFolder});
  assert.equal(result.folder, target);
  assert.equal(await fs.readFile(path.join(target, 'preferences.json'), 'utf8'), '{"ok":true}');
  assert.equal(existsSync(defaultFolder), true);
  const state = await store.read();
  assert.equal(state.pending, null);
  assert.deepEqual({path: state.removable.path, kept: state.removable.kept}, {path: defaultFolder, kept: target});
  assert.equal((await resolveProfileFolder({store, defaultFolder})).folder, target, 'the choice persists across starts');
});

test('a failed profile move keeps the old folder live and reports why', async () => {
  const root = await scratch();
  const target = path.join(root, 'chosen');
  const {store, defaultFolder} = await startup(root, {pending: {to: target, mode: 'move', from: null, requestedAt: 1}});
  const failing = async () => { throw Object.assign(new Error('copy broke'), {code: 'COPY_FAILED'}); };
  const result = await resolveProfileFolder({store, defaultFolder, copy: failing});
  assert.equal(result.folder, defaultFolder);
  const state = await store.read();
  assert.equal(state.profileFolder, null);
  assert.equal(state.pending, null);
  assert.equal(state.lastResult.ok, false);
  assert.equal(state.lastResult.code, 'COPY_FAILED');
});

test('an unreachable chosen folder is reported and never silently forgotten', async () => {
  const root = await scratch();
  const gone = path.join(root, 'unplugged');
  const {store, defaultFolder} = await startup(root, {profileFolder: gone});
  const result = await resolveProfileFolder({store, defaultFolder});
  assert.equal(result.folder, defaultFolder);
  assert.equal(result.unreachable, gone);
  const state = await store.read();
  assert.equal(state.profileFolder, gone);
  assert.equal(state.lastResult.code, 'UNREACHABLE');
});

test('a bootstrap file with unexpected content reads as defaults', async () => {
  const root = await scratch();
  const store = createBootstrapStore({folder: path.join(root, 'b')});
  await write(store.file, '{"profileFolder":"relative/path","pending":{"to":"x","mode":"evil"}}');
  const state = await store.read();
  assert.equal(state.profileFolder, null);
  assert.equal(state.pending, null);
});

async function serviceFor(root, overrides = {}) {
  const store = createBootstrapStore({folder: path.join(root, 'bootstrap')});
  const defaultProfile = path.join(root, 'AppData', 'app');
  await write(path.join(defaultProfile, 'preferences.json'), '{}');
  const documents = path.join(root, 'Documents');
  await fs.mkdir(documents, {recursive: true});
  const service = createDataFolderService({store, defaultProfile, liveProfile: defaultProfile, defaultSave: () => documents, context: () => ({installFolders: [path.join(root, 'install')]}), ...overrides});
  return {store, service, defaultProfile, documents};
}

test('a refused folder changes nothing and says which rule', async () => {
  const root = await scratch();
  const {store, service} = await serviceFor(root);
  const before = JSON.stringify(await store.read());
  const result = await service.set({which: 'profile', path: path.join(root, 'install', 'x'), mode: 'move'});
  assert.equal(result.ok, false); assert.equal(result.code, REFUSAL.INSTALL_FOLDER);
  assert.equal(JSON.stringify(await store.read()), before);
});

test('choosing a profile folder only schedules the move for the next start', async () => {
  const root = await scratch();
  const {store, service, defaultProfile} = await serviceFor(root);
  const target = path.join(root, 'elsewhere');
  const result = await service.set({which: 'profile', path: target, mode: 'move'});
  assert.equal(result.restartRequired, true);
  assert.equal(existsSync(target), false, 'nothing is copied while the application is using the folder');
  assert.equal((await store.read()).pending.to, target);
  assert.equal((await service.status()).profile.current, defaultProfile);
  await service.cancelPending();
  assert.equal((await store.read()).pending, null);
});

test('the save folder is copied and switched at once, and the old one is kept until removal is chosen', async () => {
  const root = await scratch();
  const {store, service, documents} = await serviceFor(root);
  const first = path.join(root, 'saves-one');
  assert.equal((await service.set({which: 'save', path: first, mode: 'fresh'})).ok, true);
  await write(path.join(first, 'export.txt'), 'data');
  const second = path.join(root, 'saves-two');
  const moved = await service.set({which: 'save', path: second, mode: 'move'});
  assert.equal(moved.ok, true);
  assert.equal(await fs.readFile(path.join(second, 'export.txt'), 'utf8'), 'data');
  assert.equal(existsSync(first), true);
  assert.equal(await service.saveFolder(), second);
  assert.equal((await store.read()).removable.path, first);
  assert.equal((await service.removeOld()).ok, true);
  assert.equal(existsSync(first), false);
  assert.equal((await service.reset('save')).ok, true);
  assert.equal(await service.saveFolder(), documents);
  assert.equal(existsSync(second), true, 'resetting never deletes the chosen folder');
});

test('the default save location is never copied or offered for removal', async () => {
  const root = await scratch();
  const {store, service, documents} = await serviceFor(root);
  await write(path.join(documents, 'my own file.txt'), 'personal');
  const target = path.join(root, 'new-saves');
  assert.equal((await service.set({which: 'save', path: target, mode: 'move'})).ok, true);
  assert.deepEqual(await fs.readdir(target), []);
  assert.equal((await store.read()).removable, null);
  assert.equal(await fs.readFile(path.join(documents, 'my own file.txt'), 'utf8'), 'personal');
});

test('a failed save-folder copy keeps the old folder as the live one', async () => {
  const root = await scratch();
  const failing = async () => { throw Object.assign(new Error('nope'), {code: 'COPY_FAILED'}); };
  const {store, service} = await serviceFor(root, {copy: failing});
  const first = path.join(root, 'one');
  await service.set({which: 'save', path: first, mode: 'fresh'});
  const result = await service.set({which: 'save', path: path.join(root, 'two'), mode: 'move'});
  assert.equal(result.ok, false); assert.equal(result.oldFolderKept, true);
  assert.equal((await store.read()).saveFolder, first);
});

test('removing the old profile folder is refused while it is still the live one', async () => {
  const root = await scratch();
  const {store, service, defaultProfile} = await serviceFor(root);
  await store.write({...(await store.read()), removable: {path: defaultProfile, kept: path.join(root, 'kept'), which: 'profile'}});
  const result = await service.removeOld();
  assert.equal(result.code, 'STILL_LIVE');
  assert.equal(existsSync(defaultProfile), true);
});

test('removal is refused when the new folder does not hold the old folder history', async () => {
  const root = await scratch();
  const {store, service} = await serviceFor(root, {verifyHistory: async () => false});
  const old = path.join(root, 'old'); await write(path.join(old, 'a.txt'));
  const kept = path.join(root, 'kept'); await write(path.join(kept, 'a.txt'));
  await store.write({...(await store.read()), removable: {path: old, kept, which: 'save'}});
  assert.equal((await service.removeOld()).code, 'HISTORY_NOT_VERIFIED');
  assert.equal(existsSync(old), true);
});

test('request validation accepts exact shapes only', () => {
  assert.equal(DATA_FOLDER_METHODS.size, 7);
  assert.deepEqual(validateDataFolderRequest('dataFoldersSet', {which: 'save', path: 'C:\\x', mode: 'move'}), {which: 'save', path: 'C:\\x', mode: 'move'});
  for (const bad of [{which: 'other', path: 'C:\\x', mode: 'move'}, {which: 'save', path: 'C:\\x', mode: 'delete'}, {which: 'save', path: 'C:\\x', mode: 'move', extra: 1}, {which: 'save', path: '', mode: 'move'}, {which: 'save', path: 'C:\\x\u0000', mode: 'move'}])
    assert.throws(() => validateDataFolderRequest('dataFoldersSet', bad));
  assert.throws(() => validateDataFolderRequest('dataFoldersStatus', {x: 1}));
  assert.throws(() => validateDataFolderRequest('dataFoldersCheck', {which: 'profile'}));
});

test('the managed ignore block is replaced in place and every other line is kept', () => {
  const first = mergeIgnore('mine/\n', ['a/']);
  assert.match(first, /^mine\/\n/);
  const second = mergeIgnore(first, ['b/']);
  assert.equal((second.match(new RegExp(IGNORE_BEGIN, 'g')) || []).length, 1);
  assert.match(second, /b\//); assert.doesNotMatch(second, /\na\/\n/); assert.match(second, /^mine\//);
});

test('a fresh profile folder becomes a local repository that leaves out caches, locks and logs', {skip: !gitAvailable}, async () => {
  const folder = await scratch();
  const run = createGitRunner({resolveGit: async () => 'git'});
  await write(path.join(folder, 'preferences.json'), '{}');
  await write(path.join(folder, 'Cache', 'big.bin'), 'cache');
  await write(path.join(folder, 'Drives', 'abc', 'storage', 'part'), 'encrypted');
  await write(path.join(folder, 'debug.log'), 'log');
  await write(path.join(folder, 'SingletonLock'), 'lock');
  const result = await recordSettledChange({folder, run, reason: 'a saved setting', ignoreLines: PROFILE_IGNORE});
  assert.equal(result.committed, true);
  const tracked = (await run(['ls-files'], {cwd: folder})).split(/\r?\n/).sort();
  assert.deepEqual(tracked, ['.gitignore', 'preferences.json']);
  assert.equal((await recordSettledChange({folder, run, ignoreLines: PROFILE_IGNORE})).committed, false, 'nothing changed, no empty commit');
  await write(path.join(folder, 'preferences.json'), '{"changed":true}');
  assert.equal((await recordSettledChange({folder, run, reason: 'again', ignoreLines: PROFILE_IGNORE})).committed, true);
  assert.equal((await run(['rev-list', '--count', 'HEAD'], {cwd: folder})), '2');
});

test('an existing repository is reused and its history is never rewritten', {skip: !gitAvailable}, async () => {
  const folder = await scratch();
  const run = createGitRunner({resolveGit: async () => 'git'});
  await ensureRepository({folder, run, ignoreLines: PROFILE_IGNORE});
  await write(path.join(folder, 'a.txt'));
  await recordSettledChange({folder, run, ignoreLines: PROFILE_IGNORE});
  const head = await run(['rev-parse', 'HEAD'], {cwd: folder});
  const again = await ensureRepository({folder, run, ignoreLines: PROFILE_IGNORE});
  assert.equal(again.initialised, false);
  assert.equal(await run(['rev-parse', 'HEAD'], {cwd: folder}), head);
});

test('the recorder debounces, never throws, and reports a failed commit as status only', async () => {
  const timers = [];
  let calls = 0, fail = false;
  const recorder = createSettledRecorder({record: async () => { calls++; if (fail) throw Object.assign(new Error('x'), {code: 'GIT_FAILED'}); return {head: 'abc'}; }, setTimer: fn => { timers.push(fn); return {unref() {}}; }, clearTimer: () => { timers.pop(); }});
  recorder.note('one'); recorder.note('two'); recorder.note('three');
  assert.equal(timers.length, 1, 'repeated changes share one timer');
  assert.equal(recorder.status.pending, true);
  await timers.pop()();
  assert.equal(calls, 1); assert.equal(recorder.status.lastOk, true);
  fail = true;
  await recorder.flush('now');
  assert.equal(recorder.status.lastOk, false); assert.equal(recorder.status.lastError, 'GIT_FAILED');
});

test('Git being unavailable is a status, not a failed save', async () => {
  const folder = await scratch();
  const run = createGitRunner({resolveGit: async () => { throw new Error('missing'); }});
  const recorder = createSettledRecorder({record: reason => recordSettledChange({folder, run, reason, ignoreLines: PROFILE_IGNORE})});
  await recorder.flush('x');
  assert.equal(recorder.status.lastOk, false); assert.equal(recorder.status.lastError, 'GIT_UNAVAILABLE');
});
