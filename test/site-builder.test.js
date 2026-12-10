import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {ELEMENTS, STYLE_PROPS, blankProject, createElement, addElement, moveElement, removeElement, duplicateElement, updateElement, normalizeProject, findElement, safeUrl, embedUrl} from '../src/shared/site-builder/model.js';
import {generateSite, generateCss, fill} from '../src/shared/site-builder/generate.js';
import {importHtml} from '../src/shared/site-builder/import-html.js';
import {STARTERS, SECTIONS} from '../src/shared/site-builder/starters.js';
import {createSiteBuilderService, waitHealthy} from '../src/features/site-builder/service.js';

/** A page holding one of every element type, each restyled at base, tablet, phone and hover. */
function everyElementProject() {
  let p = blankProject('Every element');
  p.dataSources = [{id: 'menu', name: 'Menu', data: {items: [{name: 'Har gow', price: 'HK$38'}, {name: 'Siu mai', price: 'HK$34'}], title: 'From data'}}];
  p = normalizeProject(p);
  const ids = {};
  for (const type of Object.keys(ELEMENTS)) {
    const props = type === 'embed' ? {src: 'https://www.openstreetmap.org/export/embed.html'} : type === 'image' ? {src: 'https://example.com/a.jpg', alt: 'A'} : {};
    const r = addElement(p, 'home', 'home-root', 99, createElement(type, {props}));
    p = r.project; ids[type] = r.id;
    p = updateElement(p, 'home', r.id, {style: {base: {padding: '4px'}, tablet: {padding: '8px'}, phone: {padding: '12px'}, hover: {opacity: '0.8'}}}).project;
  }
  p = addElement(p, 'home', ids.repeater, 0, createElement('text', {props: {text: '{{name}} costs {{price}}'}})).project;
  p = updateElement(p, 'home', ids.repeater, {bind: {source: 'menu', path: 'items'}}).project;
  p = updateElement(p, 'home', ids.heading, {bind: {source: 'menu', path: 'title'}, actions: [{kind: 'navigate', target: '/menu'}], attrs: {'data-test': 'x'}, a11y: {label: 'Main heading'}}).project;
  return {p, ids};
}

test('every element type is generated, with every breakpoint and state as CSS', () => {
  const {p, ids} = everyElementProject();
  const files = generateSite(p);
  const html = files['site/index.html'], css = files['site/assets/site.css'];
  for (const [type, id] of Object.entries(ids)) {
    assert.match(html, new RegExp('class="(check )?e-' + id + '"'), type + ' is in the page');
    assert.match(css, new RegExp('\\.e-' + id + '\\{padding:4px\\}'), type + ' base style');
    assert.match(css, new RegExp('@media \\(max-width:900px\\)\\{[^@]*\\.e-' + id + '\\{padding:8px\\}'), type + ' tablet style');
    assert.match(css, new RegExp('@media \\(max-width:600px\\)\\{[^@]*\\.e-' + id + '\\{padding:12px\\}'), type + ' phone style');
    assert.match(css, new RegExp('\\.e-' + id + ':hover\\{opacity:0.8\\}'), type + ' hover style');
  }
  assert.match(html, /Har gow costs HK\$38[\s\S]*Siu mai costs HK\$34/, 'the repeater renders each data row');
  assert.match(html, /<h2 class="e-[^"]+" data-test="x" aria-label="Main heading" data-actions="[^"]*navigate[^"]*\/menu[^"]*">From data<\/h2>/);
  assert.doesNotMatch(html, /style="/, 'no inline styles, so the content security policy holds');
  for (const f of ['Dockerfile', 'nginx.conf', 'compose.yaml', 'README.md', 'site/404.html', 'site/assets/site.js', 'site/data/menu.json']) assert.ok(files[f], f);
  assert.match(files.Dockerfile, /^FROM nginx:1\.27-alpine/m);
  assert.match(files['compose.yaml'], /"127\.0\.0\.1:8088:8080"/);
});

test('inspector settings that cannot be built are refused instead of dropped', () => {
  const p = blankProject('x');
  assert.throws(() => updateElement(p, 'home', 'home-title', {style: {base: {color: 'red;background:url(evil)'}}}), /not a valid color/);
  assert.throws(() => updateElement(p, 'home', 'home-title', {style: {base: {behaviour: 'x'}}}), /does not edit: behaviour/);
  assert.throws(() => updateElement(p, 'home', 'home-title', {attrs: {onclick: 'x()'}}), /cannot be set/);
  assert.throws(() => safeUrl('javascript:alert(1)'), /not a link/);
  assert.throws(() => embedUrl('https://evil.example/x'), /Embeds are allowed from/);
  assert.throws(() => normalizeProject({...p, pages: [{...p.pages[0], route: '/x'}]}), /route \/ \(the home page\)/);
  assert.throws(() => updateElement(p, 'home', 'home-title', {bind: {source: 'nope'}}) && normalizeProject(updateElement(p, 'home', 'home-title', {bind: {source: 'nope'}}).project), /does not exist: nope/);
  // Every style the inspector offers reaches the CSS.
  const sample = {display: 'flex', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', flex: '1 1 200px', width: '50%', maxWidth: '600px', minHeight: '10vh', height: 'auto', margin: '0 auto', padding: '1rem 2rem', color: '#123456', background: 'linear-gradient(90deg, #fff, #000)', borderRadius: '12px', border: '1px solid #ccc', boxShadow: '0 2px 6px rgba(0,0,0,0.2)', fontFamily: 'Georgia, serif', fontSize: '1.25rem', fontWeight: '700', lineHeight: '1.4', letterSpacing: '0.05em', textAlign: 'center', textTransform: 'uppercase', textDecoration: 'underline', opacity: '0.5', transform: 'translateY(-2px)', transition: 'opacity 200ms ease', objectFit: 'cover', aspectRatio: '16 / 9', position: 'sticky', top: '0', zIndex: '10', overflow: 'hidden'};
  assert.deepEqual(Object.keys(sample).sort(), Object.keys(STYLE_PROPS).sort(), 'the sample covers every editable style');
  const styled = updateElement(p, 'home', 'home-title', {style: {base: sample}}).project;
  const css = generateCss(styled);
  for (const [k, v] of Object.entries(sample)) assert.ok(css.includes(k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + ':' + v), k + ' reaches the CSS');
});

test('tree operations keep the tree whole', () => {
  let p = blankProject('x');
  const a = addElement(p, 'home', 'home-hero', 0, createElement('button')); p = a.project;
  assert.throws(() => addElement(p, 'home', a.id, 0, createElement('text')), /cannot hold/);
  assert.throws(() => moveElement(p, 'home', 'home-hero', 'home-hero', 0), /inside itself/);
  p = moveElement(p, 'home', a.id, 'home-root', 0).project;
  assert.deepEqual(p.pages[0].root.children.map(c => c.type), ['button', 'section']);
  const d = duplicateElement(p, 'home', 'home-hero'); p = d.project;
  assert.notEqual(d.id, 'home-hero');
  assert.equal(findElement(p.pages[0].root, d.id).el.children.length, 2);
  p = updateElement(p, 'home', a.id, {locked: true}).project;
  assert.throws(() => removeElement(p, 'home', a.id), /locked/);
  p = removeElement(p, 'home', d.id).project;
  assert.equal(p.pages[0].root.children.length, 2);
  assert.equal(fill('{{a.b}} {{missing}}', {a: {b: 1}}), '1 {{missing}}');
});

test('HTML import keeps content and names what it dropped; starters and sections build', () => {
  const r = importHtml('<html><head><title>Old site</title><script>evil()</script></head><body><header><nav><a href="/menu">Menu</a><a href="javascript:x">X</a></nav></header><h1 id="top">Hi <em>there</em></h1><p>Line one<br>Line two</p><img src="https://x.io/a.jpg" alt="A"><form action="https://f.io/s"><label>Email <input type="email" name="email" required></label></form><table><tr><td>cell</td></tr></table></body></html>');
  assert.equal(r.title, 'Old site');
  const types = []; const walk = e => { types.push(e.type); (e.children ?? []).forEach(walk); }; walk(r.root);
  assert.deepEqual(types, ['container', 'header', 'nav', 'link', 'link', 'heading', 'text', 'image', 'form', 'input', 'container', 'container', 'text']);
  assert.equal(r.root.children[2].props.text, 'Line one\nLine two');
  assert.ok(r.dropped.some(d => /javascript/.test(d)) && r.dropped.some(d => /tables/.test(d)) && r.dropped.some(d => /head/.test(d)));
  assert.doesNotMatch(JSON.stringify(r.root), /evil/);
  for (const s of STARTERS) assert.ok(Object.keys(generateSite(s.build('T'))).length >= 8, s.id);
  for (const k of Object.keys(SECTIONS)) assert.ok(SECTIONS[k].build().id !== SECTIONS[k].build().id, k + ' makes fresh ids');
});

test('the service keeps versions, compares and restores, round-trips project files, deploys locally with health and rollback', async () => {
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'site-'));
  const events = [];
  const svc = createSiteBuilderService({dataDir: data, randomUUID, emit: e => events.push(e), healthOptions: {tries: 20, delayMs: 50}});
  try {
    const {id, project} = await svc.dispatch('create', {name: 'Dumpling House', starter: 'menu'});
    const v2 = await svc.dispatch('save', {id, project: updateElement(project, 'home', project.pages[0].root.children[0].children[1].id, {props: {text: 'Folded fresh every morning'}}).project, message: 'New headline'});
    assert.equal(v2.version, 2);
    assert.equal((await svc.dispatch('save', {id, project: (await svc.dispatch('open', {id})).project})).unchanged, true, 'saving the same project adds no version');
    const cmp = await svc.dispatch('compare', {id, a: 1, b: 2});
    assert.doesNotMatch(cmp.a.html, /Folded fresh/); assert.match(cmp.b.html, /Folded fresh/);
    const restored = await svc.dispatch('restore', {id, version: 1});
    assert.equal(restored.version, 3);
    assert.doesNotMatch(JSON.stringify(restored.project), /Folded fresh/);
    assert.deepEqual((await svc.dispatch('versions', {id})).map(v => v.message), ['Started from menu', 'New headline', 'Restored version 1']);
    // Project file round trip: nothing lost.
    const file = await svc.dispatch('exportProject', {id});
    const back = await svc.dispatch('importProject', {text: file.text});
    assert.deepEqual(back.project, (await svc.dispatch('open', {id})).project);
    await assert.rejects(svc.dispatch('importProject', {text: '{"project":{}}'}), /not a website project/);
    // HTML import becomes a page.
    const imp = await svc.dispatch('importHtml', {id, html: '<h1>Old about</h1><p>We started in 1998.</p>', route: '/about'});
    assert.ok(imp.project.pages.some(p => p.route === '/about'));
    // Targets: only usable ones offer deploy; the others say why.
    const targets = await svc.dispatch('targets', {id});
    assert.deepEqual(targets.filter(t => t.available).map(t => t.id), ['local']);
    assert.match(targets.find(t => t.id === 'aws').detail, /AWS account/);
    await assert.rejects(svc.dispatch('deploy', {id, target: 'aws'}), /AWS account/);
    // Real local deployment: the link answers before success is reported.
    const port = 20000 + Math.floor(Math.random() * 20000);
    const p = (await svc.dispatch('open', {id})).project; p.deploy.port = port; await svc.dispatch('save', {id, project: p, message: 'Port'});
    const d1 = await svc.dispatch('deploy', {id, target: 'local'});
    assert.equal(d1.url, 'http://127.0.0.1:' + port + '/');
    assert.match(await (await fetch(d1.url)).text(), /Material File Encryptor website builder/);
    assert.match(await (await fetch(d1.url + 'menu/')).text(), /\[Item one\]/);
    assert.equal((await fetch(d1.url + '../../etc/passwd')).status, 404);
    const p2 = (await svc.dispatch('open', {id})).project; p2.pages[0].title = 'Version two'; await svc.dispatch('save', {id, project: p2});
    await svc.dispatch('deploy', {id, target: 'local'});
    assert.match(await (await fetch(d1.url)).text(), /<title>Version two<\/title>/);
    const rb = await svc.dispatch('rollback', {id, target: 'local'});
    assert.equal(rb.n, 1);
    assert.doesNotMatch(await (await fetch(d1.url)).text(), /Version two/);
    assert.deepEqual((await svc.dispatch('deployments', {id})).local.map(d => d.state), ['live', 'rolled back']);
    assert.ok(events.some(e => e.type === 'deploy-state' && e.state === 'live'));
    const list = await svc.dispatch('list');
    assert.equal(list.length, 2);
    assert.ok(list.find(x => x.id === id).live.includes(d1.url));
    assert.equal(list.find(x => x.id === id).project.name, 'Dumpling House');
    await assert.rejects(svc.dispatch('open', {id: '../x'}), /no longer exists/);
  } finally { await svc.close(); await fs.rm(data, {recursive: true, force: true}); }
});

test('a deployment that fails its health check never reports success and keeps the previous version', async () => {
  const health = await waitHealthy('http://127.0.0.1:1/', {tries: 2, delayMs: 10});
  assert.equal(health.ok, false);
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'site-'));
  const calls = [];
  const docker = {available: () => true, run: async args => { calls.push(args); return 0; }};
  const svc = createSiteBuilderService({dataDir: data, randomUUID, docker, healthOptions: {tries: 2, delayMs: 10, fetchImpl: async () => ({status: 502, text: async () => 'bad gateway'})}});
  try {
    const {id} = await svc.dispatch('create', {name: 'X'});
    await assert.rejects(svc.dispatch('deploy', {id, target: 'docker'}), /did not pass the health check \(answered 502\), so the previous version stays live/);
    assert.deepEqual(calls.map(a => a[0]), ['build', 'run', 'rm'], 'the candidate container is removed and the live one is never touched');
    assert.deepEqual((await svc.dispatch('deployments', {id})).docker, []);
  } finally { await svc.close(); await fs.rm(data, {recursive: true, force: true}); }
});
