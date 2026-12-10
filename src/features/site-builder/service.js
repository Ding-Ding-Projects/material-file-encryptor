// The website builder service: projects with a local version history, compare and restore, imports and exports,
// generated projects, and deployments with versions, a health check before success, and one-step rollback.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {normalizeProject, blankProject} from '../../shared/site-builder/model.js';
import {generateSite, slug} from '../../shared/site-builder/generate.js';
import {importHtml} from '../../shared/site-builder/import-html.js';
import {STARTERS} from '../../shared/site-builder/starters.js';

export const SITE_ACTIONS = Object.freeze(['list', 'create', 'open', 'save', 'rename', 'remove', 'versions', 'version', 'restore', 'compare', 'importHtml', 'exportProject', 'importProject', 'generate', 'targets', 'deploy', 'deployments', 'rollback', 'stopLocal', 'starters']);
const KEYS = {list: [], create: ['name', 'starter'], open: ['id'], save: ['id', 'project', 'message'], rename: ['id', 'name'], remove: ['id'], versions: ['id'], version: ['id', 'version'], restore: ['id', 'version'], compare: ['id', 'a', 'b', 'route'],
  importHtml: ['id', 'html', 'name', 'route'], exportProject: ['id'], importProject: ['text'], generate: ['id', 'version'], targets: ['id'], deploy: ['id', 'target'], deployments: ['id'], rollback: ['id', 'target'], stopLocal: ['id'], starters: []};
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const ID = /^[a-z0-9]{8,32}$/;
const idOf = v => { if (typeof v !== 'string' || !ID.test(v)) throw new Error('That website no longer exists.'); return v; };
const FILE_KIND = 'material-website-project';

/** Serves one folder of static files on 127.0.0.1 with the same safety headers as the generated nginx.conf. */
export function createStaticServer() {
  let root = null;
  const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.woff2': 'font/woff2'};
  const server = http.createServer(async (req, res) => {
    const headers = {'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-cache'};
    try {
      if (!root) { res.writeHead(503, headers); res.end('No version is deployed.'); return; }
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (url.includes('\0')) throw new Error('bad');
      let file = path.join(root, path.normalize(url).replace(/^(\.\.[\\/])+/, ''));
      if (!file.startsWith(root)) { res.writeHead(403, headers); res.end(); return; }
      let stat = await fs.stat(file).catch(() => null);
      if (stat?.isDirectory()) { file = path.join(file, 'index.html'); stat = await fs.stat(file).catch(() => null); }
      if (!stat) { res.writeHead(404, {...headers, 'Content-Type': 'text/html; charset=utf-8'}); res.end(await fs.readFile(path.join(root, '404.html')).catch(() => 'Not found')); return; }
      res.writeHead(200, {...headers, 'Content-Type': types[path.extname(file).toLowerCase()] ?? 'application/octet-stream'});
      res.end(req.method === 'HEAD' ? undefined : await fs.readFile(file));
    } catch { res.writeHead(400, headers); res.end(); }
  });
  return {
    async listen(port) { await new Promise((resolve, reject) => { server.once('error', e => reject(e.code === 'EADDRINUSE' ? new Error('Port ' + port + ' is already in use on this PC. Choose another port for this website.') : e)); server.listen(port, '127.0.0.1', resolve); }); return server.address().port; },
    setRoot: dir => { root = dir ? path.resolve(dir) : null; },
    get root() { return root; },
    close: () => new Promise(r => { server.closeAllConnections?.(); server.close(() => r()); })
  };
}

/** Waits until the address answers 200 with the builder's generator mark. */
export async function waitHealthy(url, {tries = 30, delayMs = 500, fetchImpl = globalThis.fetch} = {}) {
  let last = 'no answer';
  for (let i = 0; i < tries; i++) {
    try { const res = await fetchImpl(url, {signal: AbortSignal.timeout(3000)}); const text = await res.text(); if (res.status === 200 && text.includes('Material File Encryptor website builder')) return {ok: true}; last = 'answered ' + res.status; }
    catch (error) { last = error.cause?.code ?? error.message; }
    await new Promise(r => setTimeout(r, delayMs));
  }
  return {ok: false, reason: last};
}

/** deps: {dataDir, randomUUID, docker?: {available() -> bool, run(args, {onLine}) -> code}, aws?: {linked() -> bool}, emit, healthOptions} */
export function createSiteBuilderService({dataDir, randomUUID, docker = null, emit = () => {}, healthOptions = {}}) {
  const root = path.join(dataDir, 'site-builder');
  const dir = id => path.join(root, 'projects', idOf(id));
  const writeJson = async (file, data) => { await fs.mkdir(path.dirname(file), {recursive: true}); const tmp = file + '.' + randomUUID().slice(0, 8) + '.tmp'; await fs.writeFile(tmp, JSON.stringify(data, null, 2)); await fs.rename(tmp, file); };
  const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
  const servers = new Map();
  const locks = new Map();
  const serial = (id, work) => { const prev = locks.get(id) ?? Promise.resolve(); const next = prev.then(work, work); locks.set(id, next.catch(() => {})); return next; };

  async function versionsOf(id) {
    const vdir = path.join(dir(id), 'versions');
    const files = (await fs.readdir(vdir).catch(() => [])).filter(f => /^\d{6}\.json$/.test(f)).sort();
    const out = [];
    for (const f of files) { const v = await readJson(path.join(vdir, f)); out.push({version: Number(f.slice(0, 6)), at: v.at, message: v.message, pages: v.project.pages.length}); }
    return out;
  }
  async function loadVersion(id, version) {
    const file = path.join(dir(id), 'versions', String(version).padStart(6, '0') + '.json');
    try { return (await readJson(file)).project; } catch { throw new Error('Version ' + version + ' does not exist.'); }
  }
  async function commit(id, project, message) {
    const list = await versionsOf(id);
    const n = (list.at(-1)?.version ?? 0) + 1;
    const clean = normalizeProject(project);
    if (list.length && JSON.stringify(await loadVersion(id, list.at(-1).version)) === JSON.stringify(clean)) return {version: list.at(-1).version, unchanged: true, project: clean};
    await writeJson(path.join(dir(id), 'versions', String(n).padStart(6, '0') + '.json'), {at: new Date().toISOString(), message: String(message || 'Saved').slice(0, 200), project: clean});
    await writeJson(path.join(dir(id), 'project.json'), clean);
    return {version: n, project: clean};
  }
  async function writeGenerated(project, out) {
    await fs.rm(out, {recursive: true, force: true});
    for (const [rel, text] of Object.entries(generateSite(project))) { const f = path.join(out, rel); await fs.mkdir(path.dirname(f), {recursive: true}); await fs.writeFile(f, text); }
  }
  const deploymentsFile = id => path.join(dir(id), 'deployments.json');
  const readDeployments = async id => readJson(deploymentsFile(id)).catch(() => ({local: [], docker: []}));

  function targetsFor(project) {
    return [
      {id: 'local', name: 'Local website on this PC', available: true, detail: 'http://127.0.0.1:' + project.deploy.port + '/'},
      {id: 'docker', name: 'Website hosting machine (Docker on this PC)', available: !!docker?.available?.(), detail: docker?.available?.() ? 'Builds an image and runs it on 127.0.0.1:' + (project.deploy.port + 1) : 'Docker is not running on this PC. Start Docker Desktop to use this target.'},
      {id: 'super-local', name: 'Super website', available: false, detail: 'Needs a Super website host set up in Settings first; none is set up on this PC.'},
      {id: 'aws', name: 'Amazon Windows website', available: false, detail: 'Needs an AWS account linked in Settings; no account is linked.'},
      {id: 'aws-super', name: 'Amazon Windows super website', available: false, detail: 'Needs an AWS account linked in Settings; no account is linked.'}
    ];
  }

  async function deployLocal(id, project, version) {
    const dep = await readDeployments(id);
    const n = (dep.local.at(-1)?.n ?? 0) + 1;
    const out = path.join(dir(id), 'deploys', 'local', String(n));
    await writeGenerated(project, out);
    let s = servers.get(id);
    if (!s) { s = createStaticServer(); const port = await s.listen(project.deploy.port); s.port = port; servers.set(id, s); }
    const previous = s.root;
    s.setRoot(path.join(out, 'site'));
    const url = 'http://127.0.0.1:' + s.port + '/';
    const health = await waitHealthy(url, healthOptions);
    if (!health.ok) { s.setRoot(previous); throw new Error('The new version did not pass the health check (' + health.reason + '), so the previous one stays live.'); }
    dep.local.push({n, version, at: new Date().toISOString(), url, state: 'live'});
    for (const d of dep.local.slice(0, -1)) if (d.state === 'live') d.state = 'replaced';
    await writeJson(deploymentsFile(id), dep);
    return {target: 'local', n, version, url};
  }

  async function deployDocker(id, project, version) {
    if (!docker?.available?.()) throw new Error('Docker is not running on this PC.');
    const dep = await readDeployments(id);
    const n = (dep.docker.at(-1)?.n ?? 0) + 1, name = 'mfe-site-' + slug(project.name) + '-' + id.slice(0, 6), image = name + ':v' + n, port = project.deploy.port + 1;
    const out = path.join(dir(id), 'deploys', 'docker', String(n));
    await writeGenerated(project, out);
    const log = line => emit({type: 'deploy-log', id, target: 'docker', line});
    if (await docker.run(['build', '--pull', '-t', image, out], {onLine: log}) !== 0) throw new Error('docker build failed; see the deployment log. The previous version stays live.');
    const candidate = name + '-v' + n;
    const temp = port + 1000 > 65535 ? port - 1000 : port + 1000;
    if (await docker.run(['run', '-d', '--name', candidate, '--read-only', '--tmpfs', '/var/cache/nginx', '--tmpfs', '/var/run', '--tmpfs', '/tmp', '-p', '127.0.0.1:' + temp + ':8080', image], {onLine: log}) !== 0) throw new Error('docker run failed; the previous version stays live.');
    const health = await waitHealthy('http://127.0.0.1:' + temp + '/', healthOptions);
    await docker.run(['rm', '-f', candidate], {onLine: log});
    if (!health.ok) throw new Error('The new image did not pass the health check (' + health.reason + '), so the previous version stays live.');
    await docker.run(['rm', '-f', name], {onLine: log});
    if (await docker.run(['run', '-d', '--name', name, '--restart', 'unless-stopped', '--read-only', '--tmpfs', '/var/cache/nginx', '--tmpfs', '/var/run', '--tmpfs', '/tmp', '-p', '127.0.0.1:' + port + ':8080', image], {onLine: log}) !== 0) throw new Error('The checked image could not be started on its port.');
    const url = 'http://127.0.0.1:' + port + '/';
    const live = await waitHealthy(url, healthOptions);
    if (!live.ok) throw new Error('The site started but does not answer on ' + url + ' (' + live.reason + ').');
    dep.docker.push({n, version, image, at: new Date().toISOString(), url, state: 'live'});
    for (const d of dep.docker.slice(0, -1)) if (d.state === 'live') d.state = 'replaced';
    await writeJson(deploymentsFile(id), dep);
    return {target: 'docker', n, version, url, image};
  }

  const handlers = {
    async starters() { return STARTERS.map(s => ({id: s.id, name: s.name, description: s.description})); },
    async list() {
      const out = [];
      for (const id of (await fs.readdir(path.join(root, 'projects')).catch(() => [])).filter(n => ID.test(n))) {
        try { const p = await readJson(path.join(dir(id), 'project.json')); const v = await versionsOf(id); const dep = await readDeployments(id); out.push({id, name: p.name, pages: p.pages.length, version: v.at(-1)?.version ?? 0, savedAt: v.at(-1)?.at ?? null, live: [...dep.local, ...dep.docker].filter(d => d.state === 'live').map(d => d.url), homeHtml: generateSite(p)['site/index.html'], css: generateSite(p)['site/assets/site.css']}); }
        catch { out.push({id, name: id, broken: true}); }
      }
      return out.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
    },
    async create({name, starter}) {
      const id = randomUUID().replace(/-/g, '').slice(0, 16);
      const base = starter ? STARTERS.find(s => s.id === starter)?.build(String(name || 'My website')) : blankProject(String(name || 'My website'));
      if (!base) throw new Error('That starter does not exist.');
      const r = await commit(id, base, starter ? 'Started from ' + starter : 'Blank website');
      return {id, project: r.project, version: r.version};
    },
    async open({id}) { return {id, project: normalizeProject(await readJson(path.join(dir(id), 'project.json'))), versions: await versionsOf(id)}; },
    async save({id, project, message}) { return serial(id, async () => { const r = await commit(id, project, message); emit({type: 'saved', id, version: r.version}); return {version: r.version, unchanged: !!r.unchanged}; }); },
    async rename({id, name}) { return serial(id, async () => { const p = await readJson(path.join(dir(id), 'project.json')); p.name = String(name ?? '').slice(0, 80) || p.name; return {version: (await commit(id, p, 'Renamed')).version}; }); },
    async remove({id}) { const s = servers.get(id); if (s) { await s.close(); servers.delete(id); } await fs.rm(dir(id), {recursive: true, force: true}); return {removed: true}; },
    async versions({id}) { return versionsOf(id); },
    async version({id, version}) { return {project: await loadVersion(id, version)}; },
    async restore({id, version}) { return serial(id, async () => { const p = await loadVersion(id, version); const r = await commit(id, p, 'Restored version ' + version); return {version: r.version, project: r.project}; }); },
    async compare({id, a, b, route = '/'}) {
      const [pa, pb] = [await loadVersion(id, a), await loadVersion(id, b)];
      const page = p => { const g = generateSite(p); const key = 'site/' + (route === '/' ? '' : route.slice(1) + '/') + 'index.html'; return {html: g[key] ?? null, css: g['site/assets/site.css']}; };
      const count = p => { let n = 0; const walk = e => { n++; (e.children ?? []).forEach(walk); }; p.pages.forEach(x => walk(x.root)); return n; };
      return {a: {version: a, ...page(pa), elements: count(pa), pages: pa.pages.map(x => x.route)}, b: {version: b, ...page(pb), elements: count(pb), pages: pb.pages.map(x => x.route)}};
    },
    async importHtml({id, html, name, route}) {
      return serial(id, async () => {
        const p = await readJson(path.join(dir(id), 'project.json'));
        const r = importHtml(html);
        const want = String(route || '/imported').toLowerCase().replace(/[^a-z0-9/-]/g, '-').replace(/\/+$/, '') || '/imported';
        if (p.pages.some(x => x.route === want)) throw new Error('A page already uses the route ' + want + '. Choose another.');
        p.pages.push({id: 'page-' + randomUUID().slice(0, 8), name: String(name || r.title || 'Imported page').slice(0, 80), route: want, title: r.title, root: r.root});
        const c = await commit(id, p, 'Imported HTML into ' + want);
        return {version: c.version, project: c.project, dropped: r.dropped, route: want};
      });
    },
    async exportProject({id}) { const p = await readJson(path.join(dir(id), 'project.json')); return {name: slug(p.name) + '.website.json', text: JSON.stringify({kind: FILE_KIND, exportedAt: new Date().toISOString(), project: normalizeProject(p)}, null, 2)}; },
    async importProject({text}) {
      let data; try { data = JSON.parse(String(text)); } catch { throw new Error('That file is not a website project (not JSON).'); }
      if (data?.kind !== FILE_KIND) throw new Error('That file is not a website project from this app or its website.');
      const id = randomUUID().replace(/-/g, '').slice(0, 16);
      const r = await commit(id, data.project, 'Imported project file');
      return {id, project: r.project, version: r.version};
    },
    async generate({id, version}) { const p = version ? await loadVersion(id, version) : await readJson(path.join(dir(id), 'project.json')); return {files: generateSite(normalizeProject(p))}; },
    async targets({id}) { return targetsFor(normalizeProject(await readJson(path.join(dir(id), 'project.json')))); },
    async deploy({id, target}) {
      return serial(id, async () => {
        const project = normalizeProject(await readJson(path.join(dir(id), 'project.json')));
        const t = targetsFor(project).find(x => x.id === target);
        if (!t) throw new Error('Unknown deployment target.');
        if (!t.available) throw new Error(t.name + ': ' + t.detail);
        const version = (await versionsOf(id)).at(-1)?.version ?? 0;
        emit({type: 'deploy-state', id, target, state: 'building'});
        try { const r = target === 'local' ? await deployLocal(id, project, version) : await deployDocker(id, project, version); emit({type: 'deploy-state', id, target, state: 'live', url: r.url}); return r; }
        catch (error) { emit({type: 'deploy-state', id, target, state: 'failed', error: error.message}); throw error; }
      });
    },
    async deployments({id}) { return readDeployments(id); },
    async rollback({id, target}) {
      return serial(id, async () => {
        const dep = await readDeployments(id);
        const list = dep[target];
        if (!list) throw new Error('Unknown deployment target.');
        const live = list.findLastIndex(d => d.state === 'live');
        const prev = list.slice(0, live).findLast(d => d.state !== 'failed');
        if (live < 0 || !prev) throw new Error('There is no earlier deployment to roll back to.');
        if (target === 'local') {
          const s = servers.get(id); if (!s) throw new Error('The local website is not running; deploy it first.');
          const before = s.root;
          s.setRoot(path.join(dir(id), 'deploys', 'local', String(prev.n), 'site'));
          const h = await waitHealthy(prev.url, healthOptions);
          if (!h.ok) { s.setRoot(before); throw new Error('Deployment ' + prev.n + ' did not pass the health check, so nothing changed.'); }
        } else {
          const name = list[live].image.split(':')[0];
          await docker.run(['rm', '-f', name], {});
          if (await docker.run(['run', '-d', '--name', name, '--restart', 'unless-stopped', '--read-only', '--tmpfs', '/var/cache/nginx', '--tmpfs', '/var/run', '--tmpfs', '/tmp', '-p', new URL(prev.url).host + ':8080', prev.image], {}) !== 0) throw new Error('The earlier image could not be started.');
          const h = await waitHealthy(prev.url, healthOptions);
          if (!h.ok) throw new Error('The earlier image started but did not pass the health check.');
        }
        list[live].state = 'rolled back'; prev.state = 'live';
        await writeJson(deploymentsFile(id), dep);
        return {target, n: prev.n, version: prev.version, url: prev.url};
      });
    },
    async stopLocal({id}) { const s = servers.get(id); if (!s) return {stopped: false}; await s.close(); servers.delete(id); const dep = await readDeployments(id); for (const d of dep.local) if (d.state === 'live') d.state = 'stopped'; await writeJson(deploymentsFile(id), dep); return {stopped: true}; }
  };
  return {
    async dispatch(action, payload) {
      if (!SITE_ACTIONS.includes(action)) throw new Error('Unsupported website builder request.');
      const p = payload ?? {};
      if (!plain(p) || Object.keys(p).some(k => !KEYS[action].includes(k))) throw new Error('Unsupported website builder request.');
      return handlers[action](p);
    },
    async close() { for (const s of servers.values()) await s.close(); servers.clear(); }
  };
}
