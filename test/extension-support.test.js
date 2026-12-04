import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateManifest, parseManifest, compareVersions, LIMITS} from '../src/main/extensions-host/manifest.js';
import {filterContext, validateAnswer, assertNoSensitive, SensitiveValueError} from '../src/main/extensions-host/permissions.js';
import {runExtension, extensionEnvironment} from '../src/main/extensions-host/runner.js';
import {createExtensionsService} from '../src/main/extensions-host/service.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const builtin = path.join(repo, 'extensions', 'builtin');
const samples = path.join(repo, 'extensions', 'samples');
const base = {manifestVersion: 1, id: 'com.example.test', name: 'Test', version: '1.0.0', apiVersion: 1, description: 'A test.', runtime: 'node', entry: 'main.cjs', hooks: ['drive.unlocked'], permissions: ['drive.info']};
const temp = () => fs.mkdtemp(path.join(os.tmpdir(), 'mfe-ext-'));

async function writeExtension(dir, manifest, source) {
  await fs.mkdir(dir, {recursive: true});
  await fs.writeFile(path.join(dir, 'extension.json'), JSON.stringify(manifest));
  await fs.writeFile(path.join(dir, manifest.entry ?? 'main.cjs'), source);
}
const echoSource = `let s='';process.stdin.on('data',c=>s+=c);process.stdin.on('end',()=>{const r=JSON.parse(s);process.stdout.write(JSON.stringify({protocol:'mfe-extension/1',requestId:r.requestId,ok:true,message:JSON.stringify({context:r.context,env:Object.keys(process.env)})})+'\\n');});`;

test('a valid manifest is normalized and frozen', () => {
  const manifest = validateManifest(base);
  assert.equal(manifest.timeoutMs, LIMITS.defaultTimeoutMs);
  assert.ok(Object.isFrozen(manifest));
  assert.deepEqual(manifest.permissions, ['drive.info']);
});

test('manifest refusals name the field', () => {
  const cases = [
    [{...base, manifestVersion: 2}, 'manifestVersion'], [{...base, id: 'Bad Id'}, 'id'], [{...base, version: 'one'}, 'version'],
    [{...base, apiVersion: 9}, 'apiVersion'], [{...base, runtime: 'ruby'}, 'runtime'], [{...base, entry: '../escape.cjs'}, 'entry'],
    [{...base, entry: 'main.py'}, 'entry'], [{...base, hooks: []}, 'hooks'], [{...base, hooks: ['disk.formatted']}, 'hooks'],
    [{...base, permissions: ['everything']}, 'permissions'], [{...base, permissions: ['drive.info', 'drive.info']}, 'permissions'],
    [{...base, extra: true}, 'extra'], [{...base, timeoutMs: 999999}, 'timeoutMs'],
    [{...base, hooks: ['file.action'], permissions: ['file.path']}, 'actions'],
    [{...base, hooks: ['file.action'], actions: [{id: 'a', hook: 'file.action', title: 'A'}]}, 'permissions'],
    [{...base, hooks: ['file.action'], permissions: ['file.path'], actions: [{id: 'a', hook: 'file.action', title: 'A', fileKinds: ['txt']}]}, 'actions[0]'],
    [{...base, homepage: 'http://example.com'}, 'homepage']
  ];
  for (const [manifest, field] of cases) assert.throws(() => validateManifest(manifest), error => error.name === 'ManifestError' && error.field === field, field);
  assert.throws(() => parseManifest(Buffer.from('{not json')), /not valid JSON/);
  assert.throws(() => parseManifest(Buffer.alloc(40 * 1024, 32)), /larger than/);
});

test('versions compare, including pre-releases', () => {
  assert.equal(compareVersions('1.2.0', '1.10.0'), -1);
  assert.equal(compareVersions('2.0.0', '2.0.0-beta.1'), 1);
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
});

test('every built-in and sample manifest is valid and its entry exists', async () => {
  for (const folder of [builtin, samples]) {
    for (const dir of (await fs.readdir(folder, {withFileTypes: true})).filter(item => item.isDirectory())) {
      const manifest = parseManifest(await fs.readFile(path.join(folder, dir.name, 'extension.json')));
      assert.equal(manifest.id, dir.name);
      await fs.access(path.join(folder, dir.name, manifest.entry));
    }
  }
});

test('the context holds only what granted permissions name, and sensitive values never pass', () => {
  const full = {drive: {name: 'Work', letter: 'E', readOnly: false, root: 'E:\\'}, file: {path: 'E:\\a.txt', name: 'a.txt', size: 3}, storage: {path: 'C:\\store'}, password: 'hunter2', key: 'abc'};
  assert.deepEqual(filterContext(full, ['drive.info']), {drive: {name: 'Work', letter: 'E', readOnly: false}});
  assert.deepEqual(filterContext(full, ['file.path']), {file: {path: 'E:\\a.txt', name: 'a.txt', size: 3}});
  assert.throws(() => filterContext({drive: {name: '-----BEGIN RSA PRIVATE KEY-----'}}, ['drive.info']), SensitiveValueError);
  assert.throws(() => assertNoSensitive({context: {sessionToken: 'x'}}), SensitiveValueError);
  const env = extensionEnvironment({PATH: '/bin', GITHUB_TOKEN: 'ghp_secret', MFE_VAULT_KEY: 'k', TEMP: '/tmp'});
  assert.deepEqual(Object.keys(env).sort(), ['MFE_EXTENSION_PROTOCOL', 'PATH', 'TEMP']);
});

test('answers are validated against the protocol and the granted permissions', () => {
  const ok = {protocol: 'mfe-extension/1', requestId: 'r', ok: true};
  assert.deepEqual(validateAnswer({...ok, message: 'hi'}, {requestId: 'r', granted: []}), {ok: true, message: 'hi'});
  assert.throws(() => validateAnswer({...ok, notification: {title: 't', body: 'b'}}, {requestId: 'r', granted: []}), /"notify" permission/);
  assert.throws(() => validateAnswer({...ok, createFiles: [{name: 'x.txt', content: ''}]}, {requestId: 'r', granted: ['file.path']}), /"files.create" permission/);
  assert.throws(() => validateAnswer({...ok, createFiles: [{name: '..\\evil.txt', content: ''}]}, {requestId: 'r', granted: ['files.create']}), /plain file/);
  assert.throws(() => validateAnswer({...ok, requestId: 'other'}, {requestId: 'r', granted: []}), /different request/);
  assert.throws(() => validateAnswer({...ok, run: 'calc.exe'}, {requestId: 'r', granted: []}), /unknown field/);
  assert.throws(() => validateAnswer({...ok, message: 'x'.repeat(600)}, {requestId: 'r', granted: []}), /at most/);
});

test('a real extension process runs with a scrubbed environment and only its granted context', async () => {
  const dir = await temp();
  await writeExtension(dir, base, echoSource);
  const manifest = validateManifest(base);
  const result = await runExtension({manifest, folder: dir, event: 'drive.unlocked', context: {drive: {name: 'Work'}}, granted: ['drive.info'], env: {PATH: process.env.PATH, SECRET_TOKEN: 'x'}});
  assert.equal(result.status, 'done');
  const echoed = JSON.parse(result.answer.message);
  assert.deepEqual(echoed.context, {drive: {name: 'Work'}});
  assert.ok(!echoed.env.includes('SECRET_TOKEN'));
});

test('a run that never answers is stopped at its time limit', async () => {
  const dir = await temp();
  const manifest = validateManifest({...base, timeoutMs: 1000});
  await writeExtension(dir, manifest, 'setInterval(()=>{},1000);');
  const started = Date.now();
  const result = await runExtension({manifest, folder: dir, event: 'drive.unlocked', context: {}, granted: []});
  assert.equal(result.status, 'timeout');
  assert.match(result.reason, /^Test: stopped after 1 seconds/);
  assert.ok(Date.now() - started < 5000);
});

test('an oversized answer is stopped and ignored', async () => {
  const dir = await temp();
  const manifest = validateManifest(base);
  await writeExtension(dir, manifest, "process.stdin.resume();process.stdout.write('x'.repeat(200000));setInterval(()=>{},1000);");
  const result = await runExtension({manifest, folder: dir, event: 'drive.unlocked', context: {}, granted: []});
  assert.equal(result.status, 'too-large');
});

test('broken answers become plain failures that name the extension', async () => {
  const dir = await temp();
  const manifest = validateManifest(base);
  await writeExtension(dir, manifest, "process.stdin.resume();process.stdin.on('end',()=>{process.stdout.write('not json');});");
  assert.match((await runExtension({manifest, folder: dir, event: 'drive.unlocked', context: {}, granted: []})).reason, /^Test: its answer was not valid JSON/);
  await fs.writeFile(path.join(dir, 'main.cjs'), "process.exit(3)");
  assert.match((await runExtension({manifest, folder: dir, event: 'drive.unlocked', context: {}, granted: []})).reason, /exited with code 3/);
});

function service(dataDirectory, overrides = {}) {
  const drive = {unlocked: true, name: 'Work', letter: 'E', root: overrides.driveRoot, storagePath: overrides.storagePath, readOnly: false, language: 'en'};
  return createExtensionsService({dataDirectory, builtinDirectory: builtin, getDriveState: () => drive, ...overrides});
}

test('built-ins arrive off until allowed, and consent covers exactly the version and permissions shown', async () => {
  const data = await temp(), driveRoot = await temp();
  const host = service(data, {driveRoot});
  const list = await host.dispatch('list');
  const checksum = list.extensions.find(item => item.id === 'com.materialfileencryptor.checksum');
  assert.equal(checksum.state, 'needs-consent');
  assert.equal(checksum.builtIn, true);
  await assert.rejects(host.dispatch('setEnabled', {id: checksum.id, enabled: true}), /allow/);
  await assert.rejects(host.dispatch('consent', {id: checksum.id, version: '1.0.0', permissions: ['file.path']}), /changed while you were reviewing/);
  assert.equal((await host.dispatch('consent', {id: checksum.id, version: '1.0.0', permissions: ['files.create', 'file.path']})).state, 'on');

  // A real built-in run: the checksum lands beside the file and the original stays untouched.
  await fs.writeFile(path.join(driveRoot, 'notes.txt'), 'hello');
  const actions = await host.dispatch('actionsForFile', {file: 'notes.txt'});
  assert.deepEqual(actions.actions.map(item => item.action), ['show', 'save']);
  const run = await host.dispatch('runAction', {id: checksum.id, action: 'save', file: 'notes.txt'});
  assert.equal(run.status, 'done');
  assert.deepEqual(run.created, ['notes.txt.sha256']);
  assert.match(await fs.readFile(path.join(driveRoot, 'notes.txt.sha256'), 'utf8'), /^2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824 \*notes\.txt/);
  const again = await host.dispatch('runAction', {id: checksum.id, action: 'save', file: 'notes.txt'});
  assert.deepEqual(again.created, ['notes.txt (2).sha256']);
  await assert.rejects(host.dispatch('runAction', {id: checksum.id, action: 'show', file: '../outside.txt'}), /inside the unlocked drive/);
  assert.equal((await host.dispatch('runs', {id: checksum.id})).runs.length, 2);

  // An update that asks for a new permission turns the extension off until the person allows it again.
  const folder = path.join(data, 'extensions', checksum.id);
  const manifest = JSON.parse(await fs.readFile(path.join(folder, 'extension.json'), 'utf8'));
  await fs.writeFile(path.join(folder, 'extension.json'), JSON.stringify({...manifest, version: '1.1.0', permissions: [...manifest.permissions, 'notify']}));
  const reloaded = (await host.dispatch('reload')).extensions.find(item => item.id === checksum.id);
  assert.equal(reloaded.state, 'changed');
  assert.deepEqual(reloaded.permissions.filter(item => item.isNew).map(item => item.id), ['notify']);
  assert.equal(reloaded.modified, true);
  await assert.rejects(host.dispatch('runAction', {id: checksum.id, action: 'show', file: 'notes.txt'}), /permission/);
});

test('the master switch pauses every extension and hooks only run switched-on extensions', async () => {
  const data = await temp(), driveRoot = await temp();
  const host = service(data, {driveRoot});
  const id = 'com.materialfileencryptor.unlock-summary';
  await host.dispatch('list');
  assert.deepEqual(await host.notify('drive.unlocked'), []);
  await host.dispatch('consent', {id, version: '1.0.0', permissions: ['drive.info', 'drive.root', 'notify']});
  const events = [];
  const watched = service(data, {driveRoot, emit: event => events.push(event)});
  const [result] = await watched.notify('drive.unlocked');
  assert.equal(result.status, 'done');
  assert.match(result.message, /Work is unlocked: 0 items/);
  assert.ok(events.some(event => event.type === 'notification' && event.title === 'Drive unlocked'));
  await watched.dispatch('setMaster', {enabled: false});
  assert.equal((await watched.dispatch('list')).extensions.find(item => item.id === id).state, 'paused');
  assert.deepEqual(await watched.notify('drive.unlocked'), []);
});

test('the storage copy built-in copies only into a chosen folder outside the storage', async () => {
  const data = await temp(), storagePath = await temp(), destination = await temp();
  await fs.writeFile(path.join(storagePath, 'chunk-0001.bin'), Buffer.alloc(1024, 7));
  const host = service(data, {storagePath, pickDestination: async () => destination});
  const id = 'com.materialfileencryptor.storage-copy';
  await host.dispatch('list');
  await host.dispatch('consent', {id, version: '1.0.0', permissions: ['destination.path', 'storage.encrypted-path']});
  const result = await host.dispatch('runAction', {id, action: 'copy'});
  assert.equal(result.status, 'done', result.reason);
  const [copy] = await fs.readdir(destination);
  assert.equal((await fs.stat(path.join(destination, copy, 'chunk-0001.bin'))).size, 1024);
  const cancelled = service(data, {storagePath, pickDestination: async () => null});
  assert.equal((await cancelled.dispatch('runAction', {id, action: 'copy'})).status, 'cancelled');
});

test('adding from a folder asks before replacing a different version, and removed built-ins stay removed', async () => {
  const data = await temp(), source = await temp();
  const sample = {...base, id: 'com.example.added'};
  await writeExtension(source, sample, echoSource);
  const host = service(data, {pickFolder: async () => source});
  const first = await host.dispatch('pickFolder');
  assert.equal(first.replaces, null);
  assert.equal((await host.dispatch('addFromFolder', {token: first.token})).added, true);
  await fs.writeFile(path.join(source, 'extension.json'), JSON.stringify({...sample, version: '2.0.0'}));
  const second = await host.dispatch('pickFolder');
  assert.deepEqual(second.replaces, {version: '1.0.0', sameVersion: false});
  assert.deepEqual(await host.dispatch('addFromFolder', {token: second.token}), {added: false, needsReplace: true, current: '1.0.0', incoming: '2.0.0'});
  assert.equal((await host.dispatch('addFromFolder', {token: second.token, replace: true})).extension.version, '2.0.0');
  await assert.rejects(host.dispatch('addFromFolder', {token: 'not-a-token'}), /Choose the folder again/);

  await host.dispatch('remove', {id: 'com.materialfileencryptor.json-tidy'});
  const fresh = service(data);
  assert.ok(!(await fresh.dispatch('list')).extensions.some(item => item.id === 'com.materialfileencryptor.json-tidy'));
});

test('a broken folder shows its manifest error instead of disappearing', async () => {
  const data = await temp();
  const host = service(data);
  await host.dispatch('list');
  await fs.mkdir(path.join(data, 'extensions', 'broken'), {recursive: true});
  await fs.writeFile(path.join(data, 'extensions', 'broken', 'extension.json'), '{"manifestVersion":1}');
  const broken = (await host.dispatch('reload')).extensions.find(item => item.id === 'folder:broken');
  assert.equal(broken.state, 'error');
  assert.equal(broken.error.field, 'id');
  await assert.rejects(host.dispatch('list', {extra: 1}), /Unsupported/);
  await assert.rejects(host.dispatch('format', {}), /Unsupported/);
});

test('the desktop routes the extensions feature and the window mounts the manager', async () => {
  const {validateFeatureRequest} = await import('../src/main/validation.js');
  const {EXTENSION_ACTIONS} = await import('../src/main/extensions-host/index.js');
  for (const action of EXTENSION_ACTIONS) assert.equal(validateFeatureRequest('extensions', action, {}).action, action);
  assert.throws(() => validateFeatureRequest('extensions', 'list', {}, {browser: true}));
  const {readFile} = await import('node:fs/promises');
  const [services, app] = await Promise.all([readFile(new URL('../src/main/feature-services.js', import.meta.url), 'utf8'), readFile(new URL('../src/renderer/app.js', import.meta.url), 'utf8')]);
  assert.match(services, /feature==='extensions'.*extensionsService\(\)\.dispatch/);
  assert.match(app, /mountFeature\('extensions','Extensions'/);
});
