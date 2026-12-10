// The website builder service for the browser edition on the documentation site. It keeps the same actions and
// results as the desktop service, stores projects and numbered versions in the visitor's own browser storage, and
// delivers websites as a ZIP download instead of running a server. Deploying to this PC or Docker stays in the
// desktop application; project files move between the two.
import {normalizeProject, blankProject} from './model.js';
import {generateSite, slug} from './generate.js';
import {importHtml} from './import-html.js';
import {STARTERS} from './starters.js';
import {zipFiles} from './zip.js';

export const FILE_KIND = 'material-website-project';
const ID = /^[a-z0-9]{8,32}$/;
const idOf = v => { if (typeof v !== 'string' || !ID.test(v)) throw new Error('That website no longer exists.'); return v; };
const key = (id, ...rest) => ['site-builder', idOf(id), ...rest].join('/');
const pad = n => String(n).padStart(6, '0');

/** A store kept in memory; the site passes an IndexedDB-backed store with the same four methods. */
export function createMemoryStore() {
  const map = new Map();
  return {
    async get(k) { return map.has(k) ? structuredClone(map.get(k)) : undefined; },
    async set(k, v) { map.set(k, structuredClone(v)); },
    async delete(k) { map.delete(k); },
    async keys(prefix) { return [...map.keys()].filter(k => k.startsWith(prefix)).sort(); }
  };
}

/**
 * @param store {get, set, delete, keys}
 * @param files {pickText({title, accept}) -> {name, text} | null, download(name, bytes | string, type)}
 */
export function createBrowserSiteBuilderService({store, randomUUID = () => crypto.randomUUID(), files = null, now = () => new Date()}) {
  const locks = new Map();
  const serial = (id, work) => { const prev = locks.get(id) ?? Promise.resolve(); const next = prev.then(work, work); locks.set(id, next.catch(() => {})); return next; };
  const projectOf = async id => { const p = await store.get(key(id, 'project')); if (!p) throw new Error('That website no longer exists.'); return normalizeProject(p); };
  async function versionsOf(id) {
    const out = [];
    for (const k of await store.keys(key(id, 'v') + '/')) { const v = await store.get(k); out.push({version: Number(k.slice(-6)), at: v.at, message: v.message, pages: v.project.pages.length}); }
    return out;
  }
  async function loadVersion(id, version) { const v = await store.get(key(id, 'v', pad(version))); if (!v) throw new Error('Version ' + version + ' does not exist.'); return v.project; }
  async function commit(id, project, message) {
    const list = await versionsOf(id), clean = normalizeProject(project);
    if (list.length && JSON.stringify(await loadVersion(id, list.at(-1).version)) === JSON.stringify(clean)) return {version: list.at(-1).version, unchanged: true, project: clean};
    const n = (list.at(-1)?.version ?? 0) + 1;
    await store.set(key(id, 'v', pad(n)), {at: now().toISOString(), message: String(message || 'Saved').slice(0, 200), project: clean});
    await store.set(key(id, 'project'), clean);
    return {version: n, project: clean};
  }
  const deploymentsOf = async id => (await store.get(key(id, 'deployments'))) ?? {download: []};
  const newId = () => randomUUID().replace(/-/g, '').slice(0, 16);
  const need = () => { if (!files) throw new Error('Files cannot be opened or saved here.'); return files; };
  const zipName = p => slug(p.name) + '-website.zip';

  const handlers = {
    async starters() { return STARTERS.map(s => ({id: s.id, name: s.name, description: s.description})); },
    async list() {
      const ids = new Set((await store.keys('site-builder/')).map(k => k.split('/')[1]).filter(id => ID.test(id)));
      const out = [];
      for (const id of ids) {
        try { const p = await projectOf(id), v = await versionsOf(id); out.push({id, name: p.name, pages: p.pages.length, version: v.at(-1)?.version ?? 0, savedAt: v.at(-1)?.at ?? null, live: [], project: p}); }
        catch { out.push({id, name: id, broken: true}); }
      }
      return out.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
    },
    async create({name, starter}) {
      const id = newId();
      const base = starter ? STARTERS.find(s => s.id === starter)?.build(String(name || 'My website')) : blankProject(String(name || 'My website'));
      if (!base) throw new Error('That starter does not exist.');
      const r = await commit(id, base, starter ? 'Started from ' + starter : 'Blank website');
      return {id, project: r.project, version: r.version};
    },
    async open({id}) { return {id, project: await projectOf(id), versions: await versionsOf(id)}; },
    async save({id, project, message}) { return serial(id, async () => { await projectOf(id); const r = await commit(id, project, message); return {version: r.version, unchanged: !!r.unchanged}; }); },
    async rename({id, name}) { return serial(id, async () => { const p = await projectOf(id); p.name = String(name ?? '').slice(0, 80) || p.name; return {version: (await commit(id, p, 'Renamed')).version}; }); },
    async remove({id}) { for (const k of await store.keys(key(id) + '/')) await store.delete(k); return {removed: true}; },
    async versions({id}) { return versionsOf(id); },
    async version({id, version}) { return {project: await loadVersion(id, version)}; },
    async restore({id, version}) { return serial(id, async () => { const p = await loadVersion(id, version); const r = await commit(id, p, 'Restored version ' + version); return {version: r.version, project: r.project}; }); },
    async compare({id, a, b, route = '/'}) {
      const [pa, pb] = [await loadVersion(id, a), await loadVersion(id, b)];
      const page = p => { const g = generateSite(p); const k = 'site/' + (route === '/' ? '' : route.slice(1) + '/') + 'index.html'; return {html: g[k] ?? null, css: g['site/assets/site.css']}; };
      const count = p => { let n = 0; const walk = e => { n++; (e.children ?? []).forEach(walk); }; p.pages.forEach(x => walk(x.root)); return n; };
      return {a: {version: a, ...page(pa), project: pa, elements: count(pa), pages: pa.pages.map(x => x.route)}, b: {version: b, ...page(pb), project: pb, elements: count(pb), pages: pb.pages.map(x => x.route)}};
    },
    async importHtml({id, html, name, route}) {
      return serial(id, async () => {
        const p = await projectOf(id), r = importHtml(html);
        const want = String(route || '/imported').toLowerCase().replace(/[^a-z0-9/-]/g, '-').replace(/\/+$/, '') || '/imported';
        if (p.pages.some(x => x.route === want)) throw new Error('A page already uses the route ' + want + '. Choose another.');
        p.pages.push({id: 'page-' + randomUUID().slice(0, 8), name: String(name || r.title || 'Imported page').slice(0, 80), route: want, title: r.title, root: r.root});
        const c = await commit(id, p, 'Imported HTML into ' + want);
        return {version: c.version, project: c.project, dropped: r.dropped, route: want};
      });
    },
    async exportProject({id}) { const p = await projectOf(id); return {name: slug(p.name) + '.website.json', text: JSON.stringify({kind: FILE_KIND, exportedAt: now().toISOString(), project: p}, null, 2)}; },
    async importProject({text}) {
      let data; try { data = JSON.parse(String(text)); } catch { throw new Error('That file is not a website project (not JSON).'); }
      if (data?.kind !== FILE_KIND) throw new Error('That file is not a website project from this app or its website.');
      const id = newId(), r = await commit(id, data.project, 'Imported project file');
      return {id, project: r.project, version: r.version};
    },
    async generate({id, version}) { const p = version ? normalizeProject(await loadVersion(id, version)) : await projectOf(id); return {files: generateSite(p)}; },
    async targets({id}) {
      const p = await projectOf(id);
      return [
        {id: 'download', name: 'Download as a ZIP file', available: true, rollback: false, detail: zipName(p) + ': the static site, a Dockerfile, nginx.conf, compose.yaml and a README. Put the site folder on any static host, or run docker compose up in it.'},
        {id: 'local', name: 'Local website on this PC', available: false, detail: 'Runs from the desktop app. Save the project file here and open it in the app to deploy it with a health check and rollback.'},
        {id: 'docker', name: 'Website hosting machine (Docker on this PC)', available: false, detail: 'Runs from the desktop app, which builds and checks the image before it goes live.'}
      ];
    },
    async deploy({id, target}) {
      return serial(id, async () => {
        if (target !== 'download') throw new Error('Deploying to this PC or Docker runs from the desktop app.');
        const p = await projectOf(id), version = (await versionsOf(id)).at(-1)?.version ?? 0;
        const site = generateSite(p), bytes = zipFiles(site, {date: now()}), name = zipName(p);
        need().download(name, bytes, 'application/zip');
        const dep = await deploymentsOf(id), n = (dep.download.at(-1)?.n ?? 0) + 1;
        dep.download.push({n, version, at: now().toISOString(), state: 'downloaded', file: name, files: Object.keys(site).length, bytes: bytes.length});
        await store.set(key(id, 'deployments'), dep);
        return {target, n, version, file: name, files: Object.keys(site).length, detail: 'Version ' + version + ' was downloaded as ' + name + ' (' + Object.keys(site).length + ' files).'};
      });
    },
    async deployments({id}) { return deploymentsOf(id); },
    async rollback() { throw new Error('A downloaded website has nothing to roll back here; download an earlier version from Versions instead.'); },
    async stopLocal() { throw new Error('The local website runs from the desktop app.'); },
    // Browser stand-ins for the desktop host's file dialogs.
    async chooseHtml({id, route}) { const f = await need().pickText({title: 'Import an HTML page', accept: '.html,.htm,text/html'}); return f ? handlers.importHtml({id, html: f.text, name: f.name.replace(/\.html?$/i, ''), route}) : {chosen: false}; },
    async chooseProjectFile() { const f = await need().pickText({title: 'Open a website project file', accept: '.json,application/json'}); return f ? handlers.importProject({text: f.text}) : {chosen: false}; },
    async saveProjectFile({id}) { const out = await handlers.exportProject({id}); need().download(out.name, out.text, 'application/json'); return {saved: true}; },
    async saveGenerated({id}) { const p = await projectOf(id), site = generateSite(p); need().download(zipName(p), zipFiles(site, {date: now()}), 'application/zip'); return {saved: true, files: Object.keys(site).length, folder: zipName(p)}; },
    async openLive() { throw new Error('Live websites run from the desktop app.'); }
  };
  return {
    actions: Object.freeze(Object.keys(handlers)),
    async dispatch(action, payload = {}) {
      const handler = Object.hasOwn(handlers, action) ? handlers[action] : null;
      if (!handler) throw new Error('Unknown website builder action.');
      return handler(payload && typeof payload === 'object' ? payload : {});
    }
  };
}

/** An IndexedDB store for the browser edition. Everything stays in this browser profile. */
export function createIndexedDbStore(indexedDB = globalThis.indexedDB, name = 'material-website-builder') {
  let opening = null;
  const db = () => opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('entries');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('This browser does not allow saving websites here (storage is blocked or full).'));
  });
  const run = async (mode, work) => { const d = await db(); return new Promise((resolve, reject) => { const tx = d.transaction('entries', mode), s = tx.objectStore('entries'); const r = work(s); tx.oncomplete = () => resolve(r?.result); tx.onerror = () => reject(new Error(tx.error?.name === 'QuotaExceededError' ? 'This browser has no more room for websites. Delete a website or old versions and try again.' : 'Saving in this browser failed.')); }); };
  return {
    get: k => run('readonly', s => s.get(k)),
    set: (k, v) => run('readwrite', s => s.put(v, k)),
    delete: k => run('readwrite', s => s.delete(k)),
    keys: async prefix => ((await run('readonly', s => s.getAllKeys(IDBKeyRange.bound(prefix, prefix + '￿')))) ?? []).map(String).sort()
  };
}
