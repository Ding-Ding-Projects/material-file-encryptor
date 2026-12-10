import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {defaultProject, normalizeProject, globToRegExp, outputNames} from '../src/features/installer-builder/project.js';
import {innoScript, nsisScript, wixSource, innoString, nsisString, sfxConfig} from '../src/features/installer-builder/generators.js';
import {checkPin, fetchPlan, candidates} from '../src/features/installer-builder/toolchains.js';
import {installTestScript, parseInstallTest} from '../src/features/installer-builder/install-test.js';
import {fromPackageJson, importProject, exportProject} from '../src/features/installer-builder/convert.js';
import {createInstallerBuilderService, INSTALLER_ACTIONS} from '../src/features/installer-builder/service.js';

const base = () => defaultProject({name: 'Demo App {x}', version: '1.2.3', publisher: 'Ding $Ding', exe: 'Demo.exe', randomUUID});
const files = [{relative: 'Demo.exe', bytes: 3}, {relative: 'resources/app.asar', bytes: 5}, {relative: 'resources/sub dir/a.txt', bytes: 1}];

test('projects refuse signing, unsafe paths, unknown fields and bad versions', () => {
  const p = base();
  assert.equal(p.signing.enabled, false);
  assert.throws(() => normalizeProject({...p, signing: {enabled: true}}), /unsigned/);
  assert.throws(() => normalizeProject({...p, payload: {folder: '../elsewhere'}}), /inside the project folder/);
  assert.throws(() => normalizeProject({...p, payload: {folder: 'C:/Windows'}}), /inside the project folder/);
  assert.throws(() => normalizeProject({...p, product: {...p.product, version: '1.2'}}), /1\.2\.3/);
  assert.throws(() => normalizeProject({...p, product: {...p.product, appId: 'nope'}}), /GUID/);
  assert.throws(() => normalizeProject({...p, hooks: 'x'}), /unknown field/);
  assert.throws(() => normalizeProject({...p, targets: Object.fromEntries(Object.keys(p.targets).map(k => [k, false]))}), /at least one/);
  assert.equal(globToRegExp('*.pdb').test('a/b/c.pdb'), true);
  assert.equal(globToRegExp('locales/**').test('locales/en/x.pak'), true);
  assert.equal(globToRegExp('*.map').test('a.mapx'), false);
});

test('generated scripts escape project text for each tool and never sign', () => {
  const p = base();
  assert.equal(innoString('a"{b'), '"a""{{b"');
  assert.equal(nsisString('$x"y'), '"$$x$\\"y"');
  const iss = innoScript(p, files, {payloadDir: 'C:/p', outputDir: 'C:/o'});
  assert.match(iss, /AppName="Demo App \{\{x\}"/);
  assert.match(iss, /DestDir: "\{app\}\\resources\\sub dir"/);
  assert.match(iss, /PrivilegesRequired=lowest/);
  const nsi = nsisScript(p, files, {payloadDir: 'C:/p', outputDir: 'C:/o'});
  assert.match(nsi, /WriteRegStr HKCU .*"Publisher" "Ding \$\$Ding"/);
  assert.match(nsi, /RequestExecutionLevel user/);
  const wxs = wixSource(p, files, {payloadDir: 'C:/p'});
  assert.match(wxs, /Name="Demo App \{x\}"/);
  assert.throws(() => normalizeProject({...p, product: {...p.product, name: 'A "B"'}}), /characters/);
  assert.match(wxs, /Scope="perUser"/);
  assert.equal((wxs.match(/<ComponentRef /g) || []).length, 4);
  assert.throws(() => wixSource({...p, product: {...p.product, exe: 'Missing.exe'}}, files, {payloadDir: 'C:/p'}), /not in the payload/);
  for (const text of [iss, nsi, wxs]) assert.doesNotMatch(text, /SignTool|signtool|!finalize|-sign/i);
  assert.match(sfxConfig(p), /^;!@Install@!UTF-8!/);
});

test('tool pins refuse a changed copy and fetch plans quote paths', () => {
  assert.equal(checkPin({}, 'nsis', 'a', 'h').state, 'new');
  assert.equal(checkPin({nsis: {file: 'A', sha256: 'h'}}, 'nsis', 'a', 'h').state, 'pinned');
  assert.equal(checkPin({nsis: {file: 'a', sha256: 'h'}}, 'nsis', 'a', 'g').state, 'changed');
  const plan = fetchPlan('nsis', {dataDir: "C:\\Users\\O'Neil\\Data"});
  assert.match(plan[0].ps, /O''Neil/);
  assert.deepEqual(candidates('inno', {dataDir: 'C:\\D', env: {}}), ['C:\\D\\installer-tools\\inno-6.4.3\\ISCC.exe']);
});

test('install test refuses per-machine installers and reads its checks', () => {
  const p = base();
  assert.throws(() => installTestScript({...p, install: {...p.install, scope: 'machine'}}, 'inno', 'x.exe', 'C:\\t'), /administrator/);
  assert.match(installTestScript(p, 'nsis', "C:\\o'x.exe", 'C:\\t'), /o''x\.exe/);
  const r = parseInstallTest('{"id":"unsigned","ok":true,"note":"NotSigned"}\nnoise\n{"id":"install","ok":true,"note":"exit 0"}');
  assert.equal(r.passed, false);
  assert.equal(r.checks.find(c => c.id === 'starts').note, 'not reached');
  assert.equal(r.checks.find(c => c.id === 'unsigned').ok, true);
});

test('converters read electron-builder settings and round-trip exports', () => {
  const p = fromPackageJson({name: 'x', productName: 'Material File Encryptor', version: '1.42.0-beta.1', author: 'Ding <a@b>', build: {nsis: {guid: '6f1c0000-0000-4000-8000-0000000000aa', perMachine: true}}}, {randomUUID});
  assert.equal(p.product.version, '1.42.0');
  assert.equal(p.product.publisher, 'Ding');
  assert.equal(p.product.appId, '{6F1C0000-0000-4000-8000-0000000000AA}');
  assert.equal(p.install.scope, 'machine');
  assert.deepEqual(importProject(exportProject(p)), p);
  assert.throws(() => importProject('{'), /not JSON/);
});

test('the service creates a project and builds a real zip on any system, skipping Windows-only targets', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ib-'));
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'ibd-'));
  try {
    await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({name: 'demo', productName: 'Demo', version: '2.0.0'}));
    const pay = path.join(root, 'dist', 'win-unpacked');
    await fs.mkdir(path.join(pay, 'resources'), {recursive: true});
    await fs.writeFile(path.join(pay, 'Demo.exe'), 'exe');
    await fs.writeFile(path.join(pay, 'resources', 'app.asar'), 'asar');
    await fs.writeFile(path.join(pay, 'debug.pdb'), 'left out');
    const events = [];
    const service = createInstallerBuilderService({dataDir: data, platform: 'linux', env: {}, randomUUID, emit: e => events.push(e), run: async () => 1, powershell: async () => '', signature: async () => 'NotSigned'});
    assert.deepEqual([...INSTALLER_ACTIONS].sort(), ['build', 'cancel', 'create', 'exportProject', 'fetchTool', 'importProject', 'open', 'payload', 'save', 'status', 'test', 'tools', 'trustTool']);
    await assert.rejects(service.dispatch('status', {extra: 1}), /Unsupported/);
    await assert.rejects(service.dispatch('create', {}), /Open a project folder/);
    await service.dispatch('open', {folder: root});
    const created = await service.dispatch('create', {});
    assert.equal(created.project.product.name, 'Demo');
    const payload = await service.dispatch('payload', {});
    assert.equal(payload.files, 2);
    assert.equal(payload.left[0].relative, 'debug.pdb');
    await service.dispatch('build', {});
    await assert.rejects(service.dispatch('save', {project: created.project}), /Wait for the build/);
    const receipt = await service.waitForBuild();
    const byTarget = Object.fromEntries(receipt.results.map(r => [r.target, r.state]));
    assert.deepEqual(byTarget, {inno: 'skipped', nsis: 'skipped', msi: 'skipped', squirrel: 'skipped', sfx: 'skipped', zip: 'built'});
    const zip = path.join(root, 'out', 'installers', '2.0.0', outputNames(created.project).zip);
    const listing = execFileSync('python3', ['-c', 'import zipfile,sys;print("\\n".join(sorted(zipfile.ZipFile(sys.argv[1]).namelist())))', zip], {encoding: 'utf8'}).trim().split('\n');
    assert.deepEqual(listing, ['Demo.exe', 'resources/app.asar']);
    assert.match(receipt.results.find(r => r.target === 'zip').outputs[0].sha256, /^[0-9a-f]{64}$/);
    assert.equal((await service.dispatch('status', {})).receipt.signing, 'off');
    assert.ok(events.some(e => e.type === 'build-done'));
    await assert.rejects(service.dispatch('test', {target: 'inno'}), /Windows only/);
    await assert.rejects(service.dispatch('fetchTool', {tool: 'zip'}), /Unknown build tool/);
  } finally { await fs.rm(root, {recursive: true, force: true}); await fs.rm(data, {recursive: true, force: true}); }
});

test('a failed target keeps the earlier output and the build carries on', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ib-'));
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'ibd-'));
  try {
    await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({productName: 'Demo', version: '2.0.0'}));
    const pay = path.join(root, 'dist', 'win-unpacked'); await fs.mkdir(pay, {recursive: true}); await fs.writeFile(path.join(pay, 'Demo.exe'), 'exe');
    const tool = path.join(data, 'fake-tool.exe'); await fs.writeFile(tool, 'tool');
    const outDir = path.join(root, 'out', 'installers', '2.0.0'); await fs.mkdir(outDir, {recursive: true});
    await fs.writeFile(path.join(outDir, 'Demo-2.0.0-nsis.exe'), 'earlier');
    const service = createInstallerBuilderService({dataDir: data, platform: 'win32', env: {'ProgramFiles(x86)': path.dirname(tool)}, randomUUID, exists: async f => f === tool || f.endsWith('makensis.exe') && false,
      run: async () => 1, powershell: async () => '', signature: async () => 'NotSigned'});
    await service.dispatch('open', {folder: root}); await service.dispatch('create', {});
    await service.dispatch('build', {targets: ['nsis', 'zip']});
    const receipt = await service.waitForBuild();
    assert.equal(receipt.results.find(r => r.target === 'nsis').state, 'failed');
    assert.equal(receipt.results.find(r => r.target === 'nsis').missingTool, true);
    assert.equal(receipt.results.find(r => r.target === 'zip').state, 'built');
    assert.equal(await fs.readFile(path.join(outDir, 'Demo-2.0.0-nsis.exe'), 'utf8'), 'earlier');
  } finally { await fs.rm(root, {recursive: true, force: true}); await fs.rm(data, {recursive: true, force: true}); }
});
