/**
 * Host handlers for the full virtual disk manager beyond create, attach, resize, compact and convert: differencing chains and
 * merges, VHD Set checkpoints, identity and metadata, change tracking and mirroring, Dev Drive, native boot, the library
 * (folder scan and recent files), local operation history, and Quick pack.
 *
 * Every path still has to come from a picker, a drop the person made, the library scan they started, or a disk Windows reports;
 * every destructive step needs `confirmed: true`, which the window sends only after its super confirmation.
 */
import path from 'node:path';
import {
  validateWindowsPath, validateDifferencing, planMerge, validateMetadata, checkDevDrive, checkNativeBoot, normalizeFilters,
  parseSize, formatForPath, formatSize, GUID, VHDX_MAX, SECTOR_SIZES, DROPPABLE_EXTENSIONS, extensionOf, FILE_SYSTEMS
} from './limits.js';
import {advancedEquivalent, packGrowthParams} from './advanced-scripts.js';
import {packTarget, estimatePackSize, scanPackItems, summarizePack, describeProgress, PACK_FILE_SYSTEMS, CONTROL_WORDS} from './quick-pack.js';

const win = path.win32;
const bool = value => value === undefined || typeof value === 'boolean';
const LABEL_LIMIT = {NTFS: 32, ReFS: 32, exFAT: 15};

/** Allowed keys per advanced action. The service rejects any other key. */
export const ADVANCED_KEYS = Object.freeze({
  inspectFull: ['path'], chain: ['path'], createDifferencing: ['path', 'parentPath'], copyDisk: ['path', 'sourcePath', 'sourceDisk', 'type'],
  merge: ['path', 'targetDepth', 'confirmed'], reparent: ['path', 'parent', 'leaf', 'childDepth', 'ignoreIdMismatch', 'confirmed'],
  resetIdentifier: ['path', 'confirmed'], physicalSector: ['path', 'bytes'], metadataList: ['path'], metadataSet: ['path', 'id', 'base64', 'text'],
  metadataDelete: ['path', 'id', 'confirmed'], changeTracking: ['path', 'enabled'], queryChanges: ['path', 'since', 'offset', 'length'],
  mirror: ['path', 'destination', 'confirmed'], setCreate: ['path', 'sizeBytes', 'type'], setFromVhdx: ['path', 'destination'], setList: ['path'],
  setTake: ['path', 'label', 'writeable'], setApply: ['path', 'id', 'leafId', 'writeable', 'confirmed'], setDelete: ['path', 'id', 'persistChangeTracking', 'confirmed'],
  setActive: ['path', 'leaf'], setAttach: ['path', 'id', 'readOnly'], setOptimize: ['path'],
  attachAdvanced: ['path', 'readOnly', 'noDriveLetter', 'folder', 'atSignIn', 'online', 'clearReadOnly'], signInTasks: [], removeSignIn: ['path'], openFiles: ['path'],
  unsafeResize: ['path', 'sizeBytes', 'confirmed', 'verifiedCopy'],
  devDriveCheck: ['sizeBytes', 'format', 'type', 'path'], devDriveStatus: ['letter'], devDriveCreate: ['path', 'sizeBytes', 'type', 'label', 'trust'],
  devDriveTrust: ['letter', 'trust'], devDriveFilters: ['filters'], devDriveAntivirus: ['allow', 'confirmed'],
  bootPreflight: ['path'], bootRemoveZone: ['path'], bootImages: ['image'], bootApply: ['path', 'image', 'index', 'confirmed'], bootExport: [],
  bootAdd: ['path', 'description', 'confirmed'], bootVerify: ['id'], bootRemove: ['id', 'confirmed'], bootRestore: ['file', 'confirmed'],
  pickImage: [], pickBackup: [], pickFolder: [], pickSources: ['kind'], scanFolder: ['folder', 'depth'], library: [], history: [], clearHistory: ['confirmed'],
  quickPackDropped: ['paths'], quickPackPlan: ['items', 'fileSystem', 'diskType', 'into'], quickPackStart: ['items', 'fileSystem', 'diskType', 'copyPermissions', 'tightFit', 'into'],
  quickPackControl: ['word'], quickPackStatus: [], equivalent: ['op', 'params']
});

export function createAdvancedHandlers(ctx) {
  const {executeScript, mutate, capabilities, supported, exact, need, grant, know, isGranted, exists, pick, emit, files, resultDirectory, now, isBusy} = ctx;
  const storeFile = () => path.join(resultDirectory, 'library.json');
  let store = null, pack = null;

  async function load() {
    if (store) return store;
    try { store = JSON.parse(await files.readFile(storeFile(), 'utf8')); } catch { store = {}; }
    store.recent ??= []; store.checkpoints ??= {}; store.children ??= {}; store.history ??= []; store.boot ??= [];
    for (const item of store.recent) know(item.path);
    return store;
  }
  async function save() {
    if (!store) return;
    const temporary = storeFile() + '.' + process.pid + '.tmp';
    await files.writeFile(temporary, JSON.stringify(store), {mode: 0o600});
    await files.rename(temporary, storeFile());
  }
  async function remember(file) {
    await load();
    store.recent = [{path: file, at: now()}, ...store.recent.filter(item => item.path.toLowerCase() !== file.toLowerCase())].slice(0, 50);
    await save();
  }
  async function record(entry) {
    await load();
    store.history.push(entry);
    if (store.history.length > 2000) store.history.splice(0, store.history.length - 2000);
    await save();
  }
  const confirmed = payload => { if (payload.confirmed !== true) throw new Error('This step needs the full confirmation first.'); };
  const disk = (file, purpose = 'disk') => need(validateWindowsPath(file, {purpose}));
  const vhdx = file => { if (formatForPath(file) !== 'vhdx') throw new Error('This works on VHDX files only.'); return file; };
  const virt = async () => { const caps = await capabilities(); if (!caps.virtdisk) throw new Error('This needs the VirtDisk API (virtdisk.dll), which this computer does not have.'); return caps; };
  const read = async (name, params) => { const outcome = await executeScript(name, params, {timeoutMs: 60000}); if (outcome.status !== 'done') throw new Error(outcome.reason ?? 'The disk could not be read.'); return outcome.result; };
  const notBoot = async file => { if (/^c:\\windows\\/i.test(file)) throw new Error('Nothing inside the Windows folder is offered for this.'); };

  async function chainOf(file) {
    const result = await read('chain', {path: file});
    for (const item of result.chain ?? []) if (item.path) know(item.path);
    const links = result.chain ?? [];
    if (links.length > 1) {
      await load();
      for (let i = 0; i < links.length - 1; i++) {
        const parent = links[i + 1].path, child = links[i].path;
        const kids = store.children[parent] ?? [];
        if (!kids.some(kid => kid.toLowerCase() === child.toLowerCase())) store.children[parent] = [...kids, child];
      }
      await save();
    }
    return result;
  }

  async function children(file) {
    await load();
    const entry = Object.entries(store.children).find(([parent]) => parent.toLowerCase() === file.toLowerCase());
    return entry ? entry[1] : [];
  }

  const handlers = {
    async inspectFull(payload) { exact(payload, ADVANCED_KEYS.inspectFull); supported(); const file = disk(payload.path); await virt(); await remember(file); const result = await read('inspect_full', {path: file}); result.children = await children(file); result.protected = result.children.length > 0; return {status: 'done', result}; },
    async chain(payload) {
      exact(payload, ADVANCED_KEYS.chain); supported(); const file = disk(payload.path); await virt();
      const result = await chainOf(file);
      return {status: 'done', result: {...result, children: await children(file)}, equivalent: advancedEquivalent('testChain', {path: file})};
    },
    async createDifferencing(payload) {
      exact(payload, ADVANCED_KEYS.createDifferencing); supported();
      const request = validateDifferencing(payload); need(request.path); need(request.parentPath);
      if (await exists(request.path)) throw new Error('That file already exists. A new disk never replaces a file.');
      await virt();
      const outcome = await mutate('createDifferencing', 'create_virtdisk', {path: request.path, type: 'differencing', sizeBytes: 0, blockSizeBytes: 0, logicalSectorSize: 0, physicalSectorSize: 0, parentPath: request.parentPath, sddl: ''}, {script: true, elevate: false, equivalent: advancedEquivalent('createDifferencing', request)});
      if (outcome.status === 'done') { await load(); store.children[request.parentPath] = [...(store.children[request.parentPath] ?? []), request.path]; await save(); await remember(request.path); }
      return {...outcome, route: 'virtdisk', protectedParent: request.parentPath};
    },
    async copyDisk(payload) {
      exact(payload, ADVANCED_KEYS.copyDisk); supported();
      const target = need(validateWindowsPath(payload.path));
      if (await exists(target)) throw new Error('That file already exists. A new disk never replaces a file.');
      if ((payload.sourcePath === undefined) === (payload.sourceDisk === undefined)) throw new Error('Copy either a virtual disk file or a physical disk.');
      if (payload.sourcePath !== undefined) disk(payload.sourcePath);
      if (payload.sourceDisk !== undefined && (!Number.isInteger(payload.sourceDisk) || payload.sourceDisk < 0 || payload.sourceDisk > 256)) throw new Error('Choose a disk number.');
      if (!['fixed', 'dynamic', undefined].includes(payload.type)) throw new Error('Choose a fixed or dynamic disk.');
      await virt();
      const params = {path: target, type: payload.type ?? 'dynamic', sizeBytes: 0, blockSizeBytes: 0, logicalSectorSize: 0, physicalSectorSize: 0, parentPath: '', sourcePath: payload.sourcePath ?? '', sourceDisk: payload.sourceDisk ?? null, sddl: ''};
      return {...await mutate('copyDisk', 'create_virtdisk', params, {script: true, elevate: payload.sourceDisk !== undefined, equivalent: advancedEquivalent('copyDisk', params)}), route: 'virtdisk'};
    },
    async merge(payload) {
      exact(payload, ADVANCED_KEYS.merge); supported(); const file = disk(payload.path); confirmed(payload);
      const caps = await virt();
      const {chain = []} = await chainOf(file);
      await load();
      const plan = planMerge({chain, targetDepth: payload.targetDepth, children: store.children});
      const route = caps.hyperv ? 'hyperv' : 'virtdisk';
      const outcome = await mutate('merge', 'merge', {path: file, destination: plan.target, targetDepth: plan.targetDepth, route}, {script: true, elevate: false, equivalent: advancedEquivalent('merge', {path: file, destination: plan.target, targetDepth: plan.targetDepth})});
      return {...outcome, route, plan};
    },
    async mergePlan(payload) { return handlers.merge(payload); },
    async reparent(payload) {
      exact(payload, ADVANCED_KEYS.reparent); supported(); const file = disk(payload.path); const parent = disk(payload.parent);
      if (payload.leaf !== undefined) disk(payload.leaf);
      if (!bool(payload.ignoreIdMismatch)) throw new Error('Unsupported virtual disk request.');
      if (payload.ignoreIdMismatch) confirmed(payload);
      if (payload.childDepth !== undefined && (!Number.isInteger(payload.childDepth) || payload.childDepth < 1 || payload.childDepth > 64)) throw new Error('Choose the child depth in the chain.');
      if (payload.ignoreIdMismatch && payload.leaf) throw new Error('Skipping the identity check works offline only.');
      await virt();
      const params = {path: file, parent, leaf: payload.leaf ?? '', childDepth: payload.childDepth ?? 1, ignoreIdMismatch: payload.ignoreIdMismatch === true};
      return mutate('reparent', 'reparent', params, {script: true, elevate: false, equivalent: advancedEquivalent('reparent', params)});
    },
    async resetIdentifier(payload) { exact(payload, ADVANCED_KEYS.resetIdentifier); supported(); const file = vhdx(disk(payload.path)); confirmed(payload); await virt(); return mutate('resetIdentifier', 'reset_identifier', {path: file}, {script: true, elevate: false, equivalent: advancedEquivalent('resetIdentifier', {path: file})}); },
    async physicalSector(payload) { exact(payload, ADVANCED_KEYS.physicalSector); supported(); const file = vhdx(disk(payload.path)); if (!SECTOR_SIZES.includes(payload.bytes)) throw new Error('Sector size is 512 or 4096.'); await virt(); return mutate('physicalSector', 'physical_sector', {path: file, bytes: payload.bytes}, {script: true, elevate: false, equivalent: advancedEquivalent('physicalSector', {path: file, bytes: payload.bytes})}); },
    async metadataList(payload) { exact(payload, ADVANCED_KEYS.metadataList); supported(); const file = vhdx(disk(payload.path)); await virt(); return {status: 'done', result: await read('metadata_list', {path: file}), equivalent: advancedEquivalent('metadata')}; },
    async metadataSet(payload) {
      exact(payload, ADVANCED_KEYS.metadataSet); supported(); disk(payload.path);
      const base64 = payload.text !== undefined ? Buffer.from(String(payload.text), 'utf8').toString('base64') : payload.base64;
      const request = validateMetadata({path: payload.path, id: payload.id, base64: base64 ?? ''});
      await virt();
      return mutate('metadataSet', 'metadata_set', request, {script: true, elevate: false, equivalent: advancedEquivalent('metadata')});
    },
    async metadataDelete(payload) { exact(payload, ADVANCED_KEYS.metadataDelete); supported(); disk(payload.path); confirmed(payload); const request = validateMetadata({path: payload.path, id: payload.id}); await virt(); return mutate('metadataDelete', 'metadata_delete', request, {script: true, elevate: false, equivalent: advancedEquivalent('metadata')}); },
    async changeTracking(payload) { exact(payload, ADVANCED_KEYS.changeTracking); supported(); const file = vhdx(disk(payload.path)); if (typeof payload.enabled !== 'boolean') throw new Error('Change tracking is on or off.'); await virt(); return mutate('changeTracking', 'change_tracking', {path: file, enabled: payload.enabled}, {script: true, elevate: false, equivalent: advancedEquivalent('changeTracking', payload)}); },
    async queryChanges(payload) {
      exact(payload, ADVANCED_KEYS.queryChanges); supported(); const file = vhdx(disk(payload.path)); await virt();
      if (typeof payload.since !== 'string' || !payload.since || payload.since.length > 200) throw new Error('Give the change tracking identifier to compare with.');
      const offset = payload.offset ?? 0, length = payload.length;
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(length) || length <= 0) throw new Error('Give a byte range to query.');
      return {status: 'done', result: await read('query_changes', {path: file, since: payload.since, offset, length})};
    },
    async mirror(payload) {
      exact(payload, ADVANCED_KEYS.mirror); supported(); const file = disk(payload.path); const destination = need(validateWindowsPath(payload.destination)); confirmed(payload);
      if (formatForPath(destination) !== formatForPath(file)) throw new Error('The mirror file uses the same format as the disk.');
      if (await exists(destination)) throw new Error('The mirror file already exists. Choose a new file name.');
      await virt();
      const progressFile = path.join(resultDirectory, 'mirror-' + now() + '.json');
      const outcome = await mutate('mirror', 'mirror', {path: file, destination, progressFile}, {script: true, elevate: true, equivalent: advancedEquivalent('mirror', {destination})});
      if (outcome.status === 'done') await remember(destination);
      return outcome;
    },
    async setCreate(payload) {
      exact(payload, ADVANCED_KEYS.setCreate); supported(); const file = need(validateWindowsPath(payload.path));
      if (formatForPath(file) !== 'vhdset') throw new Error('A VHD Set file ends in .vhds.');
      if (await exists(file)) throw new Error('That file already exists. A new disk never replaces a file.');
      const sizeBytes = parseSize(payload.sizeBytes);
      if (sizeBytes > VHDX_MAX || sizeBytes % 1048576) throw new Error('Use a whole number of megabytes up to 64 TB.');
      await virt();
      const params = {path: file, sizeBytes, type: payload.type === 'fixed' ? 'fixed' : 'dynamic'};
      const outcome = await mutate('setCreate', 'set_create', params, {script: true, elevate: false, equivalent: advancedEquivalent('createSet', params)});
      for (const item of outcome.result?.files ?? []) know(item);
      if (outcome.status === 'done') await remember(file);
      return {...outcome, route: 'virtdisk'};
    },
    async setFromVhdx(payload) {
      exact(payload, ADVANCED_KEYS.setFromVhdx); supported(); const file = vhdx(disk(payload.path)); const destination = need(validateWindowsPath(payload.destination));
      if (formatForPath(destination) !== 'vhdset') throw new Error('A VHD Set file ends in .vhds.');
      if (await exists(destination)) throw new Error('The destination already exists. Choose a new file name.');
      const caps = await capabilities(); if (!caps.hyperv) throw new Error('Turning a VHDX into a VHD Set needs the Hyper-V PowerShell module (Convert-VHD). Create a new VHD Set and copy the data instead.');
      return mutate('setFromVhdx', 'set_from_vhdx', {path: file, destination}, {script: true, elevate: false, equivalent: equivalentConvert(file, destination)});
    },
    async setList(payload) {
      exact(payload, ADVANCED_KEYS.setList); supported(); const file = disk(payload.path); await virt();
      const result = await read('set_list', {path: file});
      await load();
      const own = store.checkpoints[file.toLowerCase()] ?? [];
      for (const item of result.paths ?? []) know(item);
      const known = new Set((result.checkpoints ?? []).map(item => item.id.toLowerCase()));
      const checkpoints = [...(result.checkpoints ?? []), ...own.filter(item => !known.has(item.id)).map(item => ({...item, source: 'this app'}))];
      return {status: 'done', result: {...result, checkpoints, complete: result.route === 'hyperv'}, equivalent: advancedEquivalent('setCheckpoint', {path: file})};
    },
    async setTake(payload) {
      exact(payload, ADVANCED_KEYS.setTake); supported(); const file = disk(payload.path); await virt();
      if (formatForPath(file) !== 'vhdset') throw new Error('Checkpoints belong to VHD Sets (.vhds).');
      const outcome = await mutate('setTake', 'set_take', {path: file, writeable: payload.writeable === true}, {script: true, elevate: false, equivalent: advancedEquivalent('setCheckpoint', {path: file})});
      if (outcome.status === 'done') { await load(); const list = store.checkpoints[file.toLowerCase()] ?? []; list.push({id: String(outcome.result.id).toLowerCase(), created: new Date(now()).toISOString(), label: String(payload.label ?? '').slice(0, 80)}); store.checkpoints[file.toLowerCase()] = list; await save(); }
      return outcome;
    },
    async setApply(payload) { exact(payload, ADVANCED_KEYS.setApply); supported(); const file = disk(payload.path); checkpointId(payload.id); if (payload.leafId) checkpointId(payload.leafId); confirmed(payload); await virt(); return mutate('setApply', 'set_apply', {path: file, id: payload.id, leafId: payload.leafId ?? '', writeable: payload.writeable === true}, {script: true, elevate: false, equivalent: advancedEquivalent('setCheckpoint', {path: file, id: payload.id})}); },
    async setDelete(payload) {
      exact(payload, ADVANCED_KEYS.setDelete); supported(); const file = disk(payload.path); checkpointId(payload.id); confirmed(payload); await virt();
      const outcome = await mutate('setDelete', 'set_delete', {path: file, id: payload.id, persistChangeTracking: payload.persistChangeTracking === true}, {script: true, elevate: false, equivalent: advancedEquivalent('setCheckpoint', {path: file})});
      if (outcome.status === 'done') { await load(); store.checkpoints[file.toLowerCase()] = (store.checkpoints[file.toLowerCase()] ?? []).filter(item => item.id !== payload.id.toLowerCase()); await save(); }
      return outcome;
    },
    async setActive(payload) { exact(payload, ADVANCED_KEYS.setActive); supported(); const file = disk(payload.path); const leaf = disk(payload.leaf); await virt(); return mutate('setActive', 'set_active', {path: file, leaf}, {script: true, elevate: false, equivalent: advancedEquivalent('setCheckpoint', {path: file})}); },
    async setAttach(payload) { exact(payload, ADVANCED_KEYS.setAttach); supported(); const file = disk(payload.path); checkpointId(payload.id); await virt(); return mutate('setAttach', 'set_attach', {path: file, id: payload.id, readOnly: payload.readOnly !== false}, {script: true, elevate: true, equivalent: advancedEquivalent('setCheckpoint', {path: file, id: payload.id})}); },
    async setOptimize(payload) { exact(payload, ADVANCED_KEYS.setOptimize); supported(); const file = disk(payload.path); const caps = await capabilities(); if (!caps.hyperv) throw new Error('Optimizing a VHD Set needs the Hyper-V PowerShell module (Optimize-VHDSet), which this computer does not have.'); return mutate('setOptimize', 'set_optimize', {path: file}, {script: true, elevate: true, equivalent: advancedEquivalent('setOptimize', {path: file})}); },
    async attachAdvanced(payload) {
      exact(payload, ADVANCED_KEYS.attachAdvanced); supported(); const file = disk(payload.path, 'any');
      for (const name of ['readOnly', 'noDriveLetter', 'atSignIn', 'online', 'clearReadOnly']) if (!bool(payload[name])) throw new Error('Unsupported virtual disk request.');
      let readOnly = payload.readOnly === true || extensionOf(file) === '.iso';
      const kids = await children(file);
      if (kids.length && !readOnly) readOnly = true;
      if (payload.folder !== undefined) { if (typeof payload.folder !== 'string' || !/^[A-Za-z]:\\[^<>"|?*\x00-\x1f]{0,240}$/.test(payload.folder) || /(^|\\)\.\.?(\\|$)/.test(payload.folder)) throw new Error('Choose an empty folder on an NTFS drive for the mount.'); need(payload.folder); }
      await capabilities();
      const params = {path: file, readOnly, noDriveLetter: payload.noDriveLetter === true, folder: payload.folder ?? '', atSignIn: payload.atSignIn === true, online: payload.online === true, clearReadOnly: payload.clearReadOnly === true};
      const outcome = await mutate('attach', 'attach_options', params, {script: true, elevate: true, equivalent: advancedEquivalent('attach', params)});
      await remember(file);
      return {...outcome, route: 'storage', forcedReadOnly: kids.length > 0 && payload.readOnly !== true, children: kids};
    },
    async signInTasks(payload) { exact(payload, ADVANCED_KEYS.signInTasks); supported(); return {status: 'done', result: await read('sign_in_tasks', {})}; },
    async removeSignIn(payload) { exact(payload, ADVANCED_KEYS.removeSignIn); supported(); const file = disk(payload.path, 'any'); return mutate('removeSignIn', 'remove_sign_in', {path: file}, {script: true, elevate: true}); },
    async openFiles(payload) { exact(payload, ADVANCED_KEYS.openFiles); supported(); const file = disk(payload.path, 'any'); return {status: 'done', result: await read('open_files', {path: file})}; },
    async unsafeResize(payload) {
      exact(payload, ADVANCED_KEYS.unsafeResize); supported(); const file = vhdx(disk(payload.path)); confirmed(payload);
      if (payload.verifiedCopy !== true) throw new Error('Make a verified copy before an unsafe resize.');
      const sizeBytes = parseSize(payload.sizeBytes); await virt();
      return mutate('resize', 'resize_virtdisk', {path: file, sizeBytes, shrink: true, unsafe: true, extendPartition: false}, {script: true, elevate: true, equivalent: advancedEquivalent('resize', {path: file, sizeBytes, shrink: true})});
    },
    async devDriveCheck(payload) {
      exact(payload, ADVANCED_KEYS.devDriveCheck); supported(); const caps = await capabilities();
      const file = payload.path ? validateWindowsPath(payload.path) : '';
      return {status: 'done', result: checkDevDrive({build: caps.build, memoryBytes: caps.memoryBytes, sizeBytes: payload.sizeBytes === undefined ? undefined : parseSize(payload.sizeBytes), format: payload.format ?? (file ? formatForPath(file) : 'vhdx'), type: payload.type ?? 'dynamic'})};
    },
    async devDriveStatus(payload) { exact(payload, ADVANCED_KEYS.devDriveStatus); supported(); if (payload.letter !== undefined) letter(payload.letter); return {status: 'done', result: await read('dev_drive_status', {letter: payload.letter ?? ''}), equivalent: advancedEquivalent('devDrive', {letter: payload.letter})}; },
    async devDriveCreate(payload) {
      exact(payload, ADVANCED_KEYS.devDriveCreate); supported(); const file = need(validateWindowsPath(payload.path));
      if (await exists(file)) throw new Error('That file already exists. A new disk never replaces a file.');
      const caps = await virt(); const sizeBytes = parseSize(payload.sizeBytes); const format = formatForPath(file);
      const check = checkDevDrive({build: caps.build, memoryBytes: caps.memoryBytes, sizeBytes, format, type: payload.type ?? 'dynamic', hostLetter: ''});
      if (!check.ok) throw new Error(check.problems.join(' '));
      const label = cleanLabel(payload.label ?? 'Dev Drive', 'ReFS');
      const outcome = await mutate('devDriveCreate', 'dev_drive_create', {path: file, sizeBytes, type: payload.type === 'fixed' ? 'fixed' : 'dynamic', label, trust: payload.trust === true}, {script: true, elevate: true, equivalent: advancedEquivalent('devDrive', {})});
      if (outcome.status === 'done') await remember(file);
      return {...outcome, warnings: check.warnings};
    },
    async devDriveTrust(payload) { exact(payload, ADVANCED_KEYS.devDriveTrust); supported(); letter(payload.letter); if (typeof payload.trust !== 'boolean') throw new Error('Trust is on or off.'); return mutate('devDriveTrust', 'dev_drive_trust', {letter: payload.letter.toUpperCase(), trust: payload.trust}, {script: true, elevate: true, equivalent: advancedEquivalent('devDrive', {letter: payload.letter})}); },
    async devDriveFilters(payload) { exact(payload, ADVANCED_KEYS.devDriveFilters); supported(); const filters = normalizeFilters(payload.filters); return mutate('devDriveFilters', 'dev_drive_filters', {filters}, {script: true, elevate: true, equivalent: advancedEquivalent('devDriveFilters', {filters})}); },
    async devDriveAntivirus(payload) {
      exact(payload, ADVANCED_KEYS.devDriveAntivirus); supported(); if (typeof payload.allow !== 'boolean') throw new Error('Choose to allow or disallow antivirus.');
      if (!payload.allow) confirmed(payload);
      return mutate('devDriveAntivirus', 'dev_drive_antivirus', {allow: payload.allow}, {script: true, elevate: true, equivalent: advancedEquivalent('devDriveAntivirus', payload)});
    },
    async bootPreflight(payload) {
      exact(payload, ADVANCED_KEYS.bootPreflight); supported(); const file = disk(payload.path); await virt();
      const info = await read('boot_preflight', {path: file});
      return {status: 'done', result: {...info, ...checkNativeBoot(info)}, equivalent: advancedEquivalent('nativeBoot', {path: file})};
    },
    async bootRemoveZone(payload) { exact(payload, ADVANCED_KEYS.bootRemoveZone); supported(); const file = disk(payload.path); return mutate('bootRemoveZone', 'boot_remove_zone', {path: file}, {script: true, elevate: false, equivalent: {powershell: "Remove-Item -LiteralPath '" + file.replace(/'/g, "''") + "' -Stream Zone.Identifier", diskpart: ''}}); },
    async bootImages(payload) { exact(payload, ADVANCED_KEYS.bootImages); supported(); const image = need(validateWindowsPath(payload.image, {purpose: 'image'})); return {status: 'done', result: await read('boot_images', {image})}; },
    async bootApply(payload) {
      exact(payload, ADVANCED_KEYS.bootApply); supported(); const file = disk(payload.path); const image = need(validateWindowsPath(payload.image, {purpose: 'image'})); confirmed(payload);
      if (!Number.isInteger(payload.index) || payload.index < 1 || payload.index > 256) throw new Error('Choose the image index.');
      const pre = await read('boot_preflight', {path: file}); const check = checkNativeBoot(pre); if (!check.ok) throw new Error(check.problems.join(' '));
      return mutate('bootApply', 'boot_apply', {path: file, image, index: payload.index}, {script: true, elevate: true, equivalent: advancedEquivalent('nativeBoot', {path: file, image, index: payload.index})});
    },
    async bootExport(payload) {
      exact(payload, ADVANCED_KEYS.bootExport); supported();
      const file = await pick.backup?.(); if (!file) return null;
      validateWindowsPath(file, {purpose: 'backup'});
      if (await exists(file)) throw new Error('That backup file already exists. Choose a new name.');
      const outcome = await mutate('bootExport', 'boot_export', {file}, {script: true, elevate: true, equivalent: {powershell: "bcdedit /export '" + file + "'", diskpart: ''}});
      if (outcome.status === 'done') { grant(file); await load(); store.boot.push({backup: file, at: now()}); await save(); }
      return outcome;
    },
    async bootAdd(payload) {
      exact(payload, ADVANCED_KEYS.bootAdd); supported(); const file = disk(payload.path); confirmed(payload);
      const pre = await read('boot_preflight', {path: file}); const check = checkNativeBoot(pre); if (!check.ok) throw new Error(check.problems.join(' '));
      const backup = path.join(resultDirectory, 'bcd-backup-' + now() + '.bcd');
      const description = String(payload.description ?? 'Windows (VHDX)').replace(/[^\w .()-]/g, '').slice(0, 60);
      const outcome = await mutate('bootAdd', 'boot_add', {path: file, backup, description}, {script: true, elevate: true, equivalent: advancedEquivalent('nativeBoot', {path: file, backup})});
      if (outcome.status === 'done') { grant(backup); await load(); store.boot.push({backup, entries: outcome.result.entries, path: file, at: now()}); await save(); }
      return {...outcome, restartNote: 'The manager never restarts this computer. Restart when you are ready and choose the new entry.'};
    },
    async bootVerify(payload) { exact(payload, ADVANCED_KEYS.bootVerify); supported(); bcdId(payload.id); return {status: 'done', result: await executeScript('boot_verify', {id: payload.id}, {elevate: true}).then(outcome => outcome.result ?? outcome)}; },
    async bootRemove(payload) {
      exact(payload, ADVANCED_KEYS.bootRemove); supported(); bcdId(payload.id); confirmed(payload);
      if (/^\{(current|bootmgr|default)\}$/i.test(payload.id)) throw new Error('The running and default boot entries are never removed here.');
      const backup = path.join(resultDirectory, 'bcd-backup-' + now() + '.bcd');
      const outcome = await mutate('bootRemove', 'boot_remove', {id: payload.id, backup}, {script: true, elevate: true, equivalent: advancedEquivalent('nativeBoot', {id: payload.id, backup})});
      if (outcome.status === 'done') { grant(backup); await load(); store.boot.push({backup, removed: payload.id, at: now()}); await save(); }
      return outcome;
    },
    async bootRestore(payload) { exact(payload, ADVANCED_KEYS.bootRestore); supported(); const file = need(validateWindowsPath(payload.file, {purpose: 'backup'})); confirmed(payload); return mutate('bootRestore', 'boot_restore', {file}, {script: true, elevate: true, equivalent: {powershell: "bcdedit /import '" + file + "'", diskpart: ''}}); },
    async pickImage(payload) { exact(payload, ADVANCED_KEYS.pickImage); supported(); const file = await pick.image?.(); if (!file) return null; validateWindowsPath(file, {purpose: 'image'}); grant(file); return {path: file}; },
    async pickBackup(payload) { exact(payload, ADVANCED_KEYS.pickBackup); supported(); const file = await pick.backupOpen?.(); if (!file) return null; validateWindowsPath(file, {purpose: 'backup'}); grant(file); return {path: file}; },
    async pickFolder(payload) { exact(payload, ADVANCED_KEYS.pickFolder); supported(); const folder = await pick.folder?.(); if (!folder) return null; grant(folder); return {path: folder}; },
    async pickSources(payload) {
      exact(payload, ADVANCED_KEYS.pickSources); supported();
      if (!['files', 'folders'].includes(payload.kind)) throw new Error('Pick files or folders.');
      const chosen = await pick.sources?.(payload.kind); if (!chosen?.length) return null;
      return {items: await admit(chosen)};
    },
    async quickPackDropped(payload) {
      exact(payload, ADVANCED_KEYS.quickPackDropped); supported();
      if (!Array.isArray(payload.paths) || !payload.paths.length || payload.paths.length > 512) throw new Error('Drop between 1 and 512 items at once.');
      return {items: await admit(payload.paths)};
    },
    async scanFolder(payload) {
      exact(payload, ADVANCED_KEYS.scanFolder); supported();
      const folder = need(payload.folder); const depth = payload.depth ?? 3;
      if (!Number.isInteger(depth) || depth < 0 || depth > 8) throw new Error('Scan between 0 and 8 folders deep.');
      const found = [];
      const walk = async (dir, level) => {
        let entries; try { entries = await files.readdir(dir, {withFileTypes: true}); } catch { return; }
        for (const entry of entries) {
          if (found.length >= 2000) return;
          const full = win.join(dir, entry.name);
          if (entry.isDirectory() && !entry.isSymbolicLink() && level < depth) await walk(full, level + 1);
          else if (entry.isFile() && DROPPABLE_EXTENSIONS.includes(extensionOf(entry.name))) { found.push(full); know(full); }
        }
      };
      await walk(folder, 0);
      return {files: found, truncated: found.length >= 2000};
    },
    async library(payload) { exact(payload, ADVANCED_KEYS.library); await load(); return {recent: store.recent, children: store.children, boot: store.boot}; },
    async history(payload) { exact(payload, ADVANCED_KEYS.history); await load(); return {entries: store.history.slice(-500).reverse()}; },
    async clearHistory(payload) { exact(payload, ADVANCED_KEYS.clearHistory); confirmed(payload); await load(); store.history = []; await save(); return {cleared: true}; },
    async quickPackPlan(payload) { exact(payload, ADVANCED_KEYS.quickPackPlan); supported(); return plan(payload); },
    async quickPackStart(payload) {
      exact(payload, ADVANCED_KEYS.quickPackStart); supported();
      if (pack) throw new Error('A pack is already running.');
      if (isBusy()) throw new Error('Another virtual disk operation is running. Wait for it to finish.');
      for (const name of ['copyPermissions', 'tightFit']) if (!bool(payload[name])) throw new Error('Unsupported virtual disk request.');
      const caps = await virt(); if (!caps.storage) throw new Error('Quick pack needs the Storage PowerShell module to attach and format the new disk.');
      const planned = await plan(payload);
      const id = String(now());
      const controlFile = path.join(resultDirectory, 'pack-' + id + '.control'), progressFile = path.join(resultDirectory, 'pack-' + id + '.progress.json');
      await files.writeFile(controlFile, 'run', {mode: 0o600});
      const started = now();
      pack = {controlFile, progressFile, started, target: planned.target, state: 'starting', last: null};
      emit({type: 'quickPack', state: 'starting', target: planned.target});
      const timer = setInterval(async () => {
        try { const sample = JSON.parse(await files.readFile(progressFile, 'utf8')); pack.last = describeProgress(sample, started, now()); emit({type: 'quickPack', ...pack.last, target: planned.target}); } catch { /* not written yet */ }
      }, 500);
      timer.unref?.();
      try {
        const params = {mode: planned.into ? 'add' : 'new', target: planned.target, items: planned.items.map(item => item.path), sizeBytes: planned.sizeBytes, diskType: payload.diskType === 'fixed' ? 'fixed' : 'dynamic', fileSystem: planned.fileSystem, label: planned.label, copyPermissions: payload.copyPermissions === true, tightFit: payload.tightFit === true, totalBytes: planned.totals.bytes, totalFiles: planned.totals.files, controlFile, progressFile, growth: packGrowthParams()};
        const outcome = await mutate('quickPack', 'quick_pack', params, {script: true, elevate: true, timeoutMs: 0, equivalent: advancedEquivalent('quickPack', params)});
        if (outcome.status !== 'done') return {...outcome, plan: planned};
        const result = summarizePack(outcome.result);
        if (result.status === 'stopped' && result.message === 'host-full') result.message = 'The drive holding the pack needs ' + formatSize(result.shortfallBytes) + ' more free space to grow it. The new disk was ' + (result.removed ? 'removed' : 'left in place') + ' and your files are untouched.';
        if (result.path && !result.removed) { know(result.path); await remember(result.path); }
        return {...outcome, result, plan: planned};
      } finally {
        clearInterval(timer);
        pack = null;
        await files.rm(controlFile, {force: true}).catch(() => {});
        await files.rm(progressFile, {force: true}).catch(() => {});
        emit({type: 'quickPack', state: 'ended'});
      }
    },
    async quickPackControl(payload) {
      exact(payload, ADVANCED_KEYS.quickPackControl);
      if (!CONTROL_WORDS.includes(payload.word)) throw new Error('Pause, resume or cancel.');
      if (!pack) return {running: false};
      await files.writeFile(pack.controlFile, payload.word, {mode: 0o600});
      return {running: true, word: payload.word};
    },
    async quickPackStatus(payload) { exact(payload, ADVANCED_KEYS.quickPackStatus); return pack ? {running: true, target: pack.target, progress: pack.last} : {running: false}; },
    async equivalent(payload) {
      exact(payload, ADVANCED_KEYS.equivalent);
      const params = payload.params ?? {};
      if (typeof params !== 'object' || Array.isArray(params)) throw new Error('Unsupported virtual disk request.');
      for (const value of Object.values(params)) if (!['string', 'number', 'boolean'].includes(typeof value)) throw new Error('Unsupported virtual disk request.');
      return advancedEquivalent(payload.op, params);
    }
  };

  async function admit(paths) {
    const items = [];
    for (const raw of paths) {
      if (typeof raw !== 'string' || raw.length > 32000 || !/^[A-Za-z]:\\/.test(raw) || /[\x00-\x1f<>"|?*]/.test(raw.slice(2)) || /(^|\\)\.\.?(\\|$)/.test(raw)) throw new Error('Only items on a local drive can be packed.');
      const stat = await files.lstat(raw);
      if (stat.isSymbolicLink()) throw new Error('Links and junctions are not packed: ' + win.basename(raw));
      if (!stat.isFile() && !stat.isDirectory()) throw new Error('Only files and folders can be packed.');
      grant(raw);
      items.push({path: raw, kind: stat.isDirectory() ? 'folder' : 'file', size: stat.isFile() ? stat.size : null});
    }
    return items;
  }

  async function plan(payload) {
    if (!Array.isArray(payload.items) || !payload.items.length || payload.items.length > 512) throw new Error('Drop or pick at least one file or folder.');
    const items = payload.items.map(item => { if (typeof item !== 'string' || !isGranted(item)) throw new Error('Drop or pick the items again.'); return item; });
    const admitted = await admit(items);
    const fileSystem = payload.fileSystem ?? 'NTFS';
    if (!PACK_FILE_SYSTEMS.includes(fileSystem)) throw new Error('Choose NTFS, exFAT or ReFS for a pack.');
    if (!['dynamic', 'fixed', undefined].includes(payload.diskType)) throw new Error('Choose a dynamic or fixed disk.');
    const totals = await scanPackItems(admitted, files);
    const sized = estimatePackSize(totals, {fileSystem});
    if (payload.into !== undefined) {
      const target = need(validateWindowsPath(payload.into));
      if (formatForPath(target) !== 'vhdx') throw new Error('Files can be added to a VHDX from the library.');
      return {items: admitted, into: target, target, folder: win.dirname(target), mixed: false, totals, sizeBytes: sized.sizeBytes, fileSystem, label: '', growthNote: true};
    }
    const existing = new Set();
    const folder = win.dirname(admitted[0].path);
    try { for (const name of await files.readdir(folder)) existing.add(win.join(folder, name).toLowerCase()); } catch { /* the folder listing is best effort; the script checks again */ }
    const where = packTarget(admitted, candidate => existing.has(candidate.toLowerCase()));
    return {items: admitted, ...where, totals, sizeBytes: sized.sizeBytes, dataBytes: sized.dataBytes, cluster: sized.cluster, fileSystem, label: cleanLabel(where.base, fileSystem)};
  }

  async function afterConvert(outcome, request, payload) {
    if (outcome.status === 'done') { know(request.destination); await remember(request.destination); }
    if (outcome.status !== 'done' || payload.deleteSource !== true) return outcome;
    confirmed(payload);
    const check = await executeScript('inspect_full', {path: request.destination}, {timeoutMs: 60000});
    if (check.status !== 'done' || !(check.result?.sizeBytes > 0)) return {...outcome, sourceKept: true, sourceReason: 'The new file could not be verified, so the original was kept.'};
    await files.rm(request.path);
    return {...outcome, sourceDeleted: true};
  }

  return {handlers, record, afterConvert};
}

function equivalentConvert(file, destination) { return {powershell: "Convert-VHD -Path '" + file.replace(/'/g, "''") + "' -DestinationPath '" + destination.replace(/'/g, "''") + "'", diskpart: ''}; }
function checkpointId(id) { if (typeof id !== 'string' || !GUID.test(id)) throw new Error('Choose a checkpoint.'); }
function bcdId(id) { if (typeof id !== 'string' || !/^\{[0-9a-fA-F-]{36}\}$|^\{(current|bootmgr|default)\}$/i.test(id)) throw new Error('Choose a boot entry.'); }
function letter(value) { if (typeof value !== 'string' || !/^[A-Za-z]$/.test(value)) throw new Error('Choose a drive letter.'); if (/^c$/i.test(value)) throw new Error('C: is never a Dev Drive.'); }

/** Volume label from a name: Windows label rules and the file system's length limit. */
export function cleanLabel(text, fileSystem = 'NTFS') {
  const limit = LABEL_LIMIT[fileSystem] ?? 32;
  return String(text ?? '').replace(/[\x00-\x1f"\\/:*?<>|+,.;=[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit).trim() || 'Pack';
}
export {FILE_SYSTEMS};
