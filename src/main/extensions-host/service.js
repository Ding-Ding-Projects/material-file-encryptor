import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {HOOKS, MANIFEST_FILE, ManifestError, compareVersions, parseManifest} from './manifest.js';
import {PERMISSIONS, UNENFORCEABLE, filterContext, permissionKey} from './permissions.js';
import {runExtension} from './runner.js';

export const EXTENSION_ACTIONS = Object.freeze(['list', 'catalog', 'setEnabled', 'consent', 'setMaster', 'pickFolder', 'addFromFolder', 'remove', 'reload', 'openFolder', 'runAction', 'actionsForFile', 'runs']);
const KEYS = {
  list: [], catalog: [], reload: [], openFolder: [], pickFolder: [],
  setEnabled: ['id', 'enabled'], consent: ['id', 'version', 'permissions'], setMaster: ['enabled'],
  addFromFolder: ['token', 'replace'], remove: ['id'], runAction: ['id', 'action', 'file'], actionsForFile: ['file'], runs: ['id']
};
const LIMITS = Object.freeze({maxExtensions: 64, maxFiles: 200, maxBytes: 20 * 1024 * 1024, maxDepth: 6, runsKept: 20});

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
function exact(payload, keys) {
  if (!plain(payload) || Object.keys(payload).some(key => !keys.includes(key))) throw new Error('Unsupported extension request.');
}
const validId = value => typeof value === 'string' && /^[a-z0-9.-]{3,200}$/.test(value);

/** Lists every regular file under a folder, refusing links and anything over the copy limits. */
export async function listTree(root, {limits = LIMITS} = {}) {
  const files = []; let bytes = 0;
  async function walk(dir, depth) {
    if (depth > limits.maxDepth) throw new Error('The extension folder is nested too deeply.');
    for (const entry of await fs.readdir(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`"${entry.name}" is a link; extension folders cannot contain links.`);
      if (entry.isDirectory()) { await walk(full, depth + 1); continue; }
      if (!entry.isFile()) continue;
      const stat = await fs.stat(full);
      bytes += stat.size;
      files.push({full, relative: path.relative(root, full).split(path.sep).join('/'), size: stat.size});
      if (files.length > limits.maxFiles) throw new Error(`An extension folder can hold at most ${limits.maxFiles} files.`);
      if (bytes > limits.maxBytes) throw new Error(`An extension folder can hold at most ${limits.maxBytes / 1024 / 1024} MB.`);
    }
  }
  await walk(root, 0);
  return files.sort((a, b) => a.relative.localeCompare(b.relative));
}

/** A content hash of a folder, used to tell whether the person changed a built-in extension. */
export async function folderHash(root) {
  const hash = createHash('sha256');
  for (const file of await listTree(root)) { hash.update(file.relative + '\0'); hash.update(await fs.readFile(file.full)); hash.update('\0'); }
  return hash.digest('hex');
}

async function copyTree(source, destination) {
  const files = await listTree(source);
  const staging = destination + '.incoming-' + randomUUID().slice(0, 8);
  await fs.mkdir(staging, {recursive: true});
  try {
    for (const file of files) { const target = path.join(staging, ...file.relative.split('/')); await fs.mkdir(path.dirname(target), {recursive: true}); await fs.copyFile(file.full, target); }
    const previous = destination + '.previous-' + randomUUID().slice(0, 8);
    const existed = await fs.stat(destination).then(() => true, () => false);
    if (existed) await fs.rename(destination, previous);
    try { await fs.rename(staging, destination); } catch (error) { if (existed) await fs.rename(previous, destination); throw error; }
    if (existed) await fs.rm(previous, {recursive: true, force: true});
  } finally { await fs.rm(staging, {recursive: true, force: true}).catch(() => {}); }
}

async function readManifestAt(folder) {
  const bytes = await fs.readFile(path.join(folder, MANIFEST_FILE)).catch(error => { throw new ManifestError(error.code === 'ENOENT' ? `The folder has no ${MANIFEST_FILE}.` : error.message, 'manifest'); });
  const manifest = parseManifest(bytes);
  const entry = path.join(folder, ...manifest.entry.split('/'));
  const stat = await fs.lstat(entry).catch(() => null);
  if (!stat?.isFile()) throw new ManifestError(`The entry file "${manifest.entry}" is missing.`, 'entry');
  return manifest;
}

/**
 * The extension host. It owns the extensions folder, the consent records and every run. The renderer only names extension ids,
 * action ids, a file the person picked inside the unlocked drive, and choices; folders come from native pickers that run here.
 */
export function createExtensionsService({
  dataDirectory, builtinDirectory = null, getDriveState = () => ({unlocked: false}), pickFolder = async () => null, pickDestination = async () => null,
  openPath = async () => {}, emit = () => {}, runImpl = runExtension, platform = process.platform, nodePath = process.execPath, now = () => new Date().toISOString()
} = {}) {
  if (typeof dataDirectory !== 'string') throw new Error('The extension host needs a data folder.');
  const root = path.join(path.resolve(dataDirectory), 'extensions');
  const stateFile = path.join(root, 'extensions-state.json');
  const picked = new Map();
  let state = null, entries = new Map(), loading = null, running = 0;
  const changed = () => { try { emit({type: 'changed'}); } catch { /* the window may be gone */ } };

  async function readState() {
    try { const value = JSON.parse(await fs.readFile(stateFile, 'utf8')); if (plain(value)) return {master: value.master !== false, extensions: plain(value.extensions) ? value.extensions : {}, builtins: plain(value.builtins) ? value.builtins : {}, removedBuiltins: Array.isArray(value.removedBuiltins) ? value.removedBuiltins.filter(validId) : []}; }
    catch (error) { if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error; }
    return {master: true, extensions: {}, builtins: {}, removedBuiltins: []};
  }
  async function saveState() {
    await fs.mkdir(root, {recursive: true});
    const temporary = stateFile + '.' + randomUUID() + '.tmp';
    await fs.writeFile(temporary, JSON.stringify(state, null, 1));
    await fs.rename(temporary, stateFile);
  }

  /** Copies shipped extensions in, and updates one only while its folder still matches what the app last installed. */
  async function syncBuiltins() {
    if (!builtinDirectory) return;
    const shipped = await fs.readdir(builtinDirectory, {withFileTypes: true}).catch(() => []);
    for (const dir of shipped.filter(item => item.isDirectory())) {
      const source = path.join(builtinDirectory, dir.name);
      let manifest;
      try { manifest = await readManifestAt(source); } catch { continue; }
      if (state.removedBuiltins.includes(manifest.id)) continue;
      const target = path.join(root, manifest.id), record = state.builtins[manifest.id];
      const present = await fs.stat(target).then(() => true, () => false);
      if (present && record) {
        const current = await folderHash(target).catch(() => null);
        if (current !== record.hash) { record.modified = true; continue; }
        record.modified = false;
        const installed = await readManifestAt(target).catch(() => null);
        if (installed && compareVersions(installed.version, manifest.version) >= 0) continue;
      } else if (present) continue; // a folder the person made under the same id stays theirs
      await copyTree(source, target);
      state.builtins[manifest.id] = {hash: await folderHash(target), version: manifest.version, modified: false};
    }
  }

  async function scan() {
    await fs.mkdir(root, {recursive: true});
    state ??= await readState();
    await syncBuiltins();
    const next = new Map();
    for (const dir of await fs.readdir(root, {withFileTypes: true})) {
      if (!dir.isDirectory() || dir.name.includes('.incoming-') || dir.name.includes('.previous-')) continue;
      const folder = path.join(root, dir.name);
      try {
        const manifest = await readManifestAt(folder);
        if (manifest.id !== dir.name) throw new ManifestError(`The folder is named "${dir.name}" but the manifest id is "${manifest.id}".`, 'id');
        next.set(manifest.id, {id: manifest.id, folder, manifest, error: null});
      } catch (error) { next.set('folder:' + dir.name, {id: 'folder:' + dir.name, folder, manifest: null, error: {field: error.field ?? 'manifest', message: error.message}}); }
      if (next.size >= LIMITS.maxExtensions) break;
    }
    entries = next;
    await saveState();
    return entries;
  }
  let scanned = false;
  const ready = async () => { if (scanned) return; loading ??= scan().then(() => { scanned = true; }).finally(() => { loading = null; }); await loading; };

  function stateOf(entry) {
    if (entry.error) return 'error';
    const record = state.extensions[entry.id];
    const grant = record?.grant;
    if (!grant || grant.version !== entry.manifest.version || grant.permissions !== permissionKey(entry.manifest.permissions)) return grant ? 'changed' : 'needs-consent';
    if (!state.master) return 'paused';
    return record.enabled ? 'on' : 'off';
  }
  const runsOf = id => (state.extensions[id]?.runs ?? []).slice(-LIMITS.runsKept);
  function view(entry) {
    const record = state.extensions[entry.id] ?? {};
    const builtin = state.builtins[entry.id];
    const base = {id: entry.id, folderName: path.basename(entry.folder), state: stateOf(entry), builtIn: !!builtin, modified: builtin?.modified === true, error: entry.error, runs: runsOf(entry.id)};
    if (!entry.manifest) return base;
    const m = entry.manifest;
    const previous = record.grant ? record.grant.permissions.split(',').filter(Boolean) : [];
    return {...base, name: m.name, nameYue: m.nameYue ?? null, version: m.version, description: m.description, descriptionYue: m.descriptionYue ?? null, author: m.author ?? null, homepage: m.homepage ?? null, runtime: m.runtime, timeoutMs: m.timeoutMs,
      hooks: m.hooks.map(hook => ({id: hook, en: HOOKS[hook].en, yue: HOOKS[hook].yue})), actions: m.actions.map(a => ({...a, fileKinds: [...a.fileKinds]})),
      permissions: m.permissions.map(id => ({id, en: PERMISSIONS[id].en, yue: PERMISSIONS[id].yue, isNew: !!record.grant && !previous.includes(id)})),
      grantedVersion: record.grant?.version ?? null};
  }
  const listView = () => ({master: state.master, folder: root, unenforceable: UNENFORCEABLE, extensions: [...entries.values()].map(view).sort((a, b) => (a.name ?? a.id).localeCompare(b.name ?? b.id))});

  function entryOf(id) { if (!validId(id)) throw new Error('Unknown extension.'); const entry = entries.get(id); if (!entry) throw new Error('Unknown extension.'); return entry; }
  function usable(entry) { const s = stateOf(entry); if (s !== 'on') throw new Error(s === 'paused' ? 'Extensions are switched off.' : s === 'error' ? 'This extension has a manifest error.' : s === 'off' ? 'This extension is switched off.' : 'This extension needs your permission first.'); }

  async function record(entry, run) {
    const item = state.extensions[entry.id] ??= {enabled: false, grant: null};
    item.runs = [...(item.runs ?? []), run].slice(-LIMITS.runsKept);
    await saveState(); changed();
  }

  async function execute(entry, {event, action = null, fullContext, language}) {
    const granted = [...entry.manifest.permissions];
    const context = filterContext(fullContext, granted);
    running++;
    let result;
    try { result = await runImpl({manifest: entry.manifest, folder: entry.folder, event, action, context, granted, language, platform, nodePath}); }
    catch (error) { result = {ok: false, status: 'failed', reason: `${entry.manifest.name}: ${error.message}`, durationMs: 0}; }
    finally { running--; }
    await record(entry, {at: now(), event, action, status: result.status, durationMs: result.durationMs, message: (result.ok ? result.answer?.message : result.reason)?.slice(0, 300) ?? null});
    if (result.answer?.notification) emit({type: 'notification', extension: entry.manifest.name, ...result.answer.notification});
    return result;
  }

  async function saveCreatedFiles(entry, result, besideFile) {
    const created = [];
    for (const file of result.answer?.createFiles ?? []) {
      const dir = path.dirname(besideFile), ext = path.extname(file.name), stem = file.name.slice(0, file.name.length - ext.length);
      for (let attempt = 1; attempt <= 50; attempt++) {
        const name = attempt === 1 ? file.name : `${stem} (${attempt})${ext}`;
        const target = path.join(dir, name);
        try { await fs.writeFile(target, file.content, {flag: 'wx'}); created.push(name); break; }
        catch (error) { if (error.code !== 'EEXIST') throw new Error(`${entry.manifest.name}: the new file could not be saved (${error.code ?? error.message}).`); }
      }
    }
    return created;
  }

  /** The file must be inside the unlocked drive. Paths elsewhere are refused before any extension sees them. */
  async function resolveDriveFile(file) {
    const drive = getDriveState();
    if (!drive?.unlocked || typeof drive.root !== 'string') throw new Error('Unlock a drive first.');
    if (typeof file !== 'string' || file.length > 1024 || /[\u0000-\u001f]/.test(file)) throw new Error('Choose a file inside the unlocked drive.');
    const resolved = path.resolve(drive.root, file), relative = path.relative(path.resolve(drive.root), resolved);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Choose a file inside the unlocked drive.');
    const stat = await fs.lstat(resolved).catch(() => null);
    if (!stat?.isFile()) throw new Error('Choose a file inside the unlocked drive.');
    return {drive, path: resolved, name: path.basename(resolved), size: stat.size};
  }
  const driveContext = drive => ({drive: {name: drive.name ?? null, letter: drive.letter ?? null, readOnly: drive.readOnly === true, root: drive.root ?? null}});
  const matches = (action, name) => action.fileKinds.includes('*') || action.fileKinds.includes(path.extname(name).toLowerCase());

  const handlers = {
    async list(payload) { exact(payload, KEYS.list); await ready(); return listView(); },
    async catalog(payload) { exact(payload, KEYS.catalog); return {hooks: Object.entries(HOOKS).map(([id, hook]) => ({id, ...hook})), permissions: Object.entries(PERMISSIONS).map(([id, p]) => ({id, en: p.en, yue: p.yue})), unenforceable: UNENFORCEABLE}; },
    async reload(payload) { exact(payload, KEYS.reload); await scan(); changed(); return listView(); },
    async openFolder(payload) { exact(payload, KEYS.openFolder); await fs.mkdir(root, {recursive: true}); await openPath(root); return {opened: true}; },
    async setMaster(payload) { exact(payload, KEYS.setMaster); if (typeof payload.enabled !== 'boolean') throw new Error('Unsupported extension request.'); await ready(); state.master = payload.enabled; await saveState(); changed(); return listView(); },
    async setEnabled(payload) {
      exact(payload, KEYS.setEnabled); if (typeof payload.enabled !== 'boolean') throw new Error('Unsupported extension request.');
      await ready(); const entry = entryOf(payload.id);
      if (payload.enabled && !['on', 'off', 'paused'].includes(stateOf(entry))) throw new Error('Review and allow this extension’s permissions first.');
      (state.extensions[entry.id] ??= {enabled: false, grant: null}).enabled = payload.enabled;
      await saveState(); changed(); return view(entry);
    },
    /** Consent covers exactly the version and permissions the person saw. A different list or version is refused. */
    async consent(payload) {
      exact(payload, KEYS.consent); await ready(); const entry = entryOf(payload.id);
      if (!entry.manifest) throw new Error('This extension has a manifest error.');
      if (payload.version !== entry.manifest.version || !Array.isArray(payload.permissions) || permissionKey(payload.permissions) !== permissionKey(entry.manifest.permissions)) throw new Error('The extension changed while you were reviewing it. Review it again.');
      const item = state.extensions[entry.id] ??= {enabled: false, grant: null};
      item.grant = {version: entry.manifest.version, permissions: permissionKey(entry.manifest.permissions), at: now()};
      item.enabled = true;
      await saveState(); changed(); return view(entry);
    },
    async pickFolder(payload) {
      exact(payload, KEYS.pickFolder); await ready();
      const folder = await pickFolder();
      if (!folder) return {picked: false};
      const manifest = await readManifestAt(folder);
      const token = randomUUID(); picked.set(token, {folder: path.resolve(folder), manifest});
      if (picked.size > 8) picked.delete(picked.keys().next().value);
      const current = entries.get(manifest.id)?.manifest ?? null;
      return {picked: true, token, id: manifest.id, name: manifest.name, version: manifest.version, permissions: manifest.permissions, replaces: current ? {version: current.version, sameVersion: current.version === manifest.version} : null};
    },
    async addFromFolder(payload) {
      exact(payload, KEYS.addFromFolder); await ready();
      const chosen = picked.get(payload.token); if (!chosen) throw new Error('Choose the folder again.');
      const manifest = await readManifestAt(chosen.folder);
      if (manifest.id !== chosen.manifest.id || manifest.version !== chosen.manifest.version || permissionKey(manifest.permissions) !== permissionKey(chosen.manifest.permissions)) throw new Error('The folder changed after you chose it. Choose it again.');
      const existing = entries.get(manifest.id);
      if (existing?.manifest && existing.manifest.version !== manifest.version && payload.replace !== true) return {added: false, needsReplace: true, current: existing.manifest.version, incoming: manifest.version};
      if (!existing && entries.size >= LIMITS.maxExtensions) throw new Error(`At most ${LIMITS.maxExtensions} extensions can be installed.`);
      await copyTree(chosen.folder, path.join(root, manifest.id));
      picked.delete(payload.token);
      if (state.builtins[manifest.id]) { delete state.builtins[manifest.id]; }
      await scan(); changed();
      return {added: true, extension: view(entries.get(manifest.id))};
    },
    async remove(payload) {
      exact(payload, KEYS.remove); await ready(); const entry = entryOf(payload.id);
      await fs.rm(entry.folder, {recursive: true, force: true});
      const id = entry.manifest?.id;
      if (id) { delete state.extensions[id]; if (state.builtins[id]) { delete state.builtins[id]; state.removedBuiltins.push(id); } }
      await scan(); changed(); return {removed: true};
    },
    async runs(payload) { exact(payload, KEYS.runs); await ready(); return {runs: runsOf(entryOf(payload.id).id)}; },
    async actionsForFile(payload) {
      exact(payload, KEYS.actionsForFile); await ready();
      const file = await resolveDriveFile(payload.file).catch(() => null);
      if (!file) return {actions: []};
      const out = [];
      for (const entry of entries.values()) if (entry.manifest && stateOf(entry) === 'on') for (const action of entry.manifest.actions) if (action.hook === 'file.action' && matches(action, file.name)) out.push({id: entry.id, action: action.id, title: action.title, titleYue: action.titleYue ?? null, extension: entry.manifest.name});
      return {actions: out};
    },
    async runAction(payload) {
      exact(payload, KEYS.runAction); await ready();
      const entry = entryOf(payload.id); usable(entry);
      const action = entry.manifest.actions.find(item => item.id === payload.action);
      if (!action) throw new Error('This extension has no such action.');
      const drive = getDriveState();
      if (action.hook === 'file.action') {
        const file = await resolveDriveFile(payload.file);
        if (!matches(action, file.name)) throw new Error('This action does not handle that kind of file.');
        const result = await execute(entry, {event: 'file.action', action: action.id, fullContext: {...driveContext(file.drive), file: {path: file.path, name: file.name, size: file.size}}, language: drive.language});
        const created = result.ok ? await saveCreatedFiles(entry, result, file.path) : [];
        return {...summary(result), created};
      }
      if (action.hook === 'backup.target') {
        if (payload.file !== undefined) throw new Error('Unsupported extension request.');
        if (!drive?.storagePath) throw new Error('Open a drive first, so the app knows which encrypted storage to copy.');
        const destination = await pickDestination();
        if (!destination) return {status: 'cancelled', ok: false, reason: null};
        const result = await execute(entry, {event: 'backup.target', action: action.id, fullContext: {...driveContext(drive), storage: {path: drive.storagePath}, destination: {path: destination}}, language: drive.language});
        return summary(result);
      }
      throw new Error('This action cannot be run directly.');
    }
  };
  const summary = result => ({ok: result.ok, status: result.status, message: result.answer?.message ?? null, reason: result.reason ?? null, durationMs: result.durationMs});

  return {
    async dispatch(action, payload = {}) {
      if (!EXTENSION_ACTIONS.includes(action)) throw new Error('Unsupported extension request.');
      return handlers[action](payload);
    },
    /** Called by the app after a drive event. Runs every switched-on extension that hooks it, one at a time, and never throws. */
    async notify(event, drive = getDriveState()) {
      if (!['drive.unlocked', 'drive.locked'].includes(event)) throw new Error('Unknown extension event.');
      try { await ready(); } catch { return []; }
      const results = [];
      for (const entry of entries.values()) {
        if (!entry.manifest || stateOf(entry) !== 'on' || !entry.manifest.hooks.includes(event)) continue;
        try { results.push({id: entry.id, ...summary(await execute(entry, {event, fullContext: driveContext(drive ?? {}), language: drive?.language}))}); }
        catch (error) { results.push({id: entry.id, ok: false, status: 'refused', reason: `${entry.manifest.name}: ${error.message}`}); }
      }
      return results;
    },
    get pending() { return running; },
    root
  };
}
