import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, readFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createBrowserSiteBuilderService, createMemoryStore, FILE_KIND} from '../src/shared/site-builder/browser-service.js';
import {zipFiles, crc32} from '../src/shared/site-builder/zip.js';
import {generateSite} from '../src/shared/site-builder/generate.js';

const setup = () => {
  const downloads = [], picks = [];
  const files = {download: (name, content, type) => downloads.push({name, content, type}), pickText: async () => picks.shift() ?? null};
  return {svc: createBrowserSiteBuilderService({store: createMemoryStore(), randomUUID, files}), downloads, picks};
};

test('website builder browser edition: projects, versions, compare and restore work like the desktop service', async () => {
  const {svc} = setup();
  assert.deepEqual((await svc.dispatch('starters')).map(s => s.id), ['landing', 'menu', 'portfolio']);
  const {id, version} = await svc.dispatch('create', {name: 'Shop', starter: 'landing'});
  assert.equal(version, 1);
  const opened = await svc.dispatch('open', {id});
  const changed = structuredClone(opened.project); changed.name = 'Shop 2';
  assert.deepEqual(await svc.dispatch('save', {id, project: changed, message: 'rename'}), {version: 2, unchanged: false});
  assert.deepEqual(await svc.dispatch('save', {id, project: changed}), {version: 2, unchanged: true});
  assert.deepEqual((await svc.dispatch('versions', {id})).map(v => v.version), [1, 2]);
  const cmp = await svc.dispatch('compare', {id, a: 1, b: 2});
  assert.equal(cmp.a.project.name, 'Shop'); assert.equal(cmp.b.project.name, 'Shop 2'); assert.match(cmp.a.html, /<html/);
  const restored = await svc.dispatch('restore', {id, version: 1});
  assert.deepEqual([restored.version, restored.project.name], [3, 'Shop']);
  const list = await svc.dispatch('list');
  assert.deepEqual(list.map(p => [p.name, p.version, p.pages]), [['Shop', 3, 1]]);
  await svc.dispatch('remove', {id});
  assert.deepEqual(await svc.dispatch('list'), []);
  await assert.rejects(svc.dispatch('open', {id}), /no longer exists/);
  await assert.rejects(svc.dispatch('open', {id: '../x'}), /no longer exists/);
  await assert.rejects(svc.dispatch('nope'), /Unknown/);
});

test('website builder browser edition: HTML import, project files and the browser file stand-ins', async () => {
  const {svc, downloads, picks} = setup();
  const {id} = await svc.dispatch('create', {name: 'Blank'});
  picks.push({name: 'about.html', text: '<html><head><title>About</title></head><body><h1>About us</h1><script>alert(1)</script></body></html>'});
  const imported = await svc.dispatch('chooseHtml', {id, route: '/about'});
  assert.equal(imported.route, '/about');
  assert.ok(imported.dropped.length >= 1, 'the script is reported, not silently dropped');
  await assert.rejects(svc.dispatch('importHtml', {id, html: '<p>x</p>', route: '/about'}), /already uses the route/);
  assert.deepEqual(await svc.dispatch('chooseHtml', {id}), {chosen: false});
  assert.deepEqual(await svc.dispatch('saveProjectFile', {id}), {saved: true});
  const file = downloads.pop();
  assert.equal(file.name, 'blank.website.json');
  assert.equal(JSON.parse(file.content).kind, FILE_KIND);
  picks.push({name: file.name, text: file.content});
  const copy = await svc.dispatch('chooseProjectFile');
  assert.equal(copy.project.pages.length, 2);
  await assert.rejects(svc.dispatch('importProject', {text: '{"kind":"other"}'}), /not a website project/);
  await assert.rejects(svc.dispatch('importProject', {text: 'nope'}), /not JSON/);
});

test('website builder browser edition: download is the only deploy target here and produces a valid ZIP of the site', async () => {
  const {svc, downloads} = setup();
  const {id} = await svc.dispatch('create', {name: 'Menu', starter: 'menu'});
  const targets = await svc.dispatch('targets', {id});
  assert.deepEqual(targets.map(t => [t.id, t.available]), [['download', true], ['local', false], ['docker', false]]);
  await assert.rejects(svc.dispatch('deploy', {id, target: 'local'}), /desktop app/);
  const r = await svc.dispatch('deploy', {id, target: 'download'});
  assert.equal(r.file, 'menu-website.zip'); assert.match(r.detail, /downloaded as menu-website\.zip/);
  const {content, type} = downloads.pop();
  assert.equal(type, 'application/zip');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'site-zip-')), zip = path.join(dir, 'site.zip');
  writeFileSync(zip, content);
  const names = JSON.parse(execFileSync('python3', ['-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps(sorted(z.namelist())))', zip], {encoding: 'utf8'}));
  const expected = generateSite((await svc.dispatch('open', {id})).project);
  assert.deepEqual(names, Object.keys(expected).sort());
  assert.ok(names.includes('Dockerfile') && names.includes('site/index.html'));
  const deps = await svc.dispatch('deployments', {id});
  assert.deepEqual(deps.download.map(d => [d.n, d.state]), [[1, 'downloaded']]);
  await assert.rejects(svc.dispatch('rollback', {id, target: 'download'}), /nothing to roll back/);
  const gen = await svc.dispatch('saveGenerated', {id});
  assert.equal(gen.files, Object.keys(expected).length);
});

test('zip writer: correct CRC and refuses unsafe names', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.throws(() => zipFiles({'../x': 'a'}), /Unsafe/);
  assert.throws(() => zipFiles({'/x': 'a'}), /Unsafe/);
  const bytes = zipFiles({'a.txt': 'hello', 'b/c.txt': 'world'});
  assert.equal(new DataView(bytes.buffer).getUint32(0, true), 0x04034b50);
});

test('the documentation workspace mounts the website builder with browser storage and bundles its styles', () => {
  const workspace = readFileSync(new URL('../docs/site/workspace.js', import.meta.url), 'utf8');
  assert.match(workspace, /\['site-builder','Website builder'\]/);
  assert.match(workspace, /createBrowserSiteBuilderService\(\{store:createIndexedDbStore\(\)/);
  const build = readFileSync(new URL('../scripts/build-site-workspace.mjs', import.meta.url), 'utf8');
  assert.match(build, /src\/renderer\/features\/site-builder\/site-builder\.css/);
});
