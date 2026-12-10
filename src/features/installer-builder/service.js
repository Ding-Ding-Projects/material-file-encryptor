// The installer builder service: opens a project folder, keeps installer.isproj.json, reports tools, builds, tests.
import fs from 'node:fs/promises';
import path from 'node:path';
import {PROJECT_FILE, TARGETS, TARGET_LABELS, normalizeProject, outputNames} from './project.js';
import {TOOLCHAINS, candidates, checkPin, fetchPlan} from './toolchains.js';
import {scanPayload, payloadTree} from './payload.js';
import {buildProject, sha256File} from './builder.js';
import {installTestScript, parseInstallTest} from './install-test.js';
import {fromPackageJson, exportProject, importProject, fromInstallerScript} from './convert.js';

export const INSTALLER_ACTIONS = Object.freeze(['status', 'open', 'create', 'save', 'payload', 'tools', 'fetchTool', 'trustTool', 'build', 'cancel', 'test', 'importProject', 'exportProject', 'previewScript', 'createFromScript']);
const KEYS = {status: [], open: ['folder'], create: [], save: ['project'], payload: [], tools: [], fetchTool: ['tool'], trustTool: ['tool'], build: ['targets'], cancel: [], test: ['target'], importProject: ['text'], exportProject: [], previewScript: ['kind', 'text'], createFromScript: ['kind', 'text']};
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
function exact(action, payload) {
  if (!INSTALLER_ACTIONS.includes(action)) throw new Error('Unsupported installer builder request.');
  const p = payload ?? {};
  if (!plain(p) || Object.keys(p).some(k => !KEYS[action].includes(k))) throw new Error('Unsupported installer builder request.');
  return p;
}
const toolId = v => { if (!TARGETS.includes(v) || TOOLCHAINS[v].kind === 'builtin') throw new Error('Unknown build tool.'); return v; };

/**
 * deps: {dataDir, platform, env, randomUUID, emit(event), exists(file), run(file, args, opts) -> code,
 * powershell(script, {timeoutMs}) -> stdout, signature(file) -> status string}
 */
export function createInstallerBuilderService(deps) {
  const {dataDir, platform, env, randomUUID, emit = () => {}, run, powershell, signature, elevated} = deps;
  const stateFile = path.join(dataDir, 'installer-builder.json');
  const pinsFile = path.join(dataDir, 'installer-tools', 'pins.json');
  let folder = null, job = null, loaded = false;
  const readJson = async (file, fallback) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
  const writeJson = async (file, data) => { await fs.mkdir(path.dirname(file), {recursive: true}); const tmp = file + '.' + randomUUID() + '.tmp'; await fs.writeFile(tmp, JSON.stringify(data, null, 2) + '\n'); await fs.rename(tmp, file); };
  const ensure = async () => { if (!loaded) { loaded = true; const s = await readJson(stateFile, {}); folder = typeof s.folder === 'string' ? s.folder : null; } };
  const needFolder = () => { if (!folder) throw new Error('Open a project folder first.'); return folder; };
  const projectPath = () => path.join(needFolder(), PROJECT_FILE);
  const loadProject = async () => { const data = await readJson(projectPath(), null); return data ? normalizeProject(data) : null; };
  const needProject = async () => { const p = await loadProject(); if (!p) throw new Error('This folder has no installer project yet. Create one first.'); return p; };
  const exists = deps.exists ?? (async f => fs.access(f).then(() => true, () => false));

  async function toolStatus() {
    const pins = await readJson(pinsFile, {});
    const out = [];
    for (const id of TARGETS) {
      const t = TOOLCHAINS[id];
      if (t.kind === 'builtin') { out.push({id, name: t.name, version: t.version, state: t.windowsOnly && platform !== 'win32' ? 'windows-only' : 'ready', builtIn: true}); continue; }
      if (platform !== 'win32') { out.push({id, name: t.name, version: t.version, state: 'windows-only'}); continue; }
      let found = null;
      for (const c of candidates(id, {dataDir, env})) if (await exists(c)) { found = c; break; }
      if (!found) { out.push({id, name: t.name, version: t.version, state: 'missing', source: t.source}); continue; }
      const sha = await sha256File(found);
      const pin = checkPin(pins, id, found, sha);
      out.push({id, name: t.name, version: t.version, state: pin.state === 'changed' ? 'changed' : 'ready', pinned: pin.state === 'pinned', file: found, sha256: sha});
    }
    return out;
  }

  async function findTool(id) {
    const tools = await toolStatus();
    const t = tools.find(x => x.id === id);
    if (t.state === 'changed') throw new Error(TOOLCHAINS[id].name + ' changed since it was pinned. Check it, then choose Trust this copy.');
    if (t.state !== 'ready') return null;
    if (!t.pinned) { const pins = await readJson(pinsFile, {}); pins[id] = {file: t.file, sha256: t.sha256, version: TOOLCHAINS[id].version, at: new Date().toISOString()}; await writeJson(pinsFile, pins); }
    return t.file;
  }

  const handlers = {
    async status() {
      await ensure();
      if (!folder) return {folder: null, project: null, tools: await toolStatus(), job: job?.view ?? null};
      const project = await loadProject();
      const receipt = project ? await readJson(path.join(folder, project.output, project.product.version, 'build-receipt.json'), null) : null;
      return {folder, project, names: project ? outputNames(project) : null, labels: TARGET_LABELS, receipt, tools: await toolStatus(), job: job?.view ?? null};
    },
    async open({folder: f}) {
      if (typeof f !== 'string' || !path.isAbsolute(f)) throw new Error('Choose a project folder.');
      const stat = await fs.stat(f).catch(() => null);
      if (!stat?.isDirectory()) throw new Error('That folder does not exist.');
      await ensure(); folder = f; await writeJson(stateFile, {folder});
      return handlers.status();
    },
    async create() {
      await ensure();
      if (await loadProject()) throw new Error('This folder already has an installer project.');
      const pkg = await readJson(path.join(needFolder(), 'package.json'), null);
      if (!pkg) throw new Error('This folder has no package.json to read the app from.');
      const project = fromPackageJson(pkg, {randomUUID});
      await writeJson(projectPath(), project);
      return handlers.status();
    },
    async save({project}) { await ensure(); if (job) throw new Error('Wait for the build to finish before changing the project.'); await writeJson(projectPath(), normalizeProject(project)); return handlers.status(); },
    async payload() {
      await ensure(); const project = await needProject();
      const scan = await scanPayload(path.join(folder, project.payload.folder), project.payload.exclude);
      return {files: scan.files.length, bytes: scan.bytes, left: scan.left, tree: payloadTree(scan.files)};
    },
    async tools() { await ensure(); return toolStatus(); },
    async fetchTool({tool}) {
      const id = toolId(tool);
      if (platform !== 'win32') throw new Error('Build tools are fetched on Windows only.');
      for (const step of fetchPlan(id, {dataDir})) { emit({type: 'tool', tool: id, say: step.say}); await powershell(step.ps, {timeoutMs: 15 * 60 * 1000}); }
      const t = (await toolStatus()).find(x => x.id === id);
      if (t.state !== 'ready') throw new Error(TOOLCHAINS[id].name + ' was fetched but could not be found afterwards.');
      await findTool(id);
      return toolStatus();
    },
    async trustTool({tool}) {
      const id = toolId(tool);
      const t = (await toolStatus()).find(x => x.id === id);
      if (!t.file) throw new Error('That tool is not installed.');
      const pins = await readJson(pinsFile, {}); pins[id] = {file: t.file, sha256: t.sha256, version: TOOLCHAINS[id].version, at: new Date().toISOString()}; await writeJson(pinsFile, pins);
      return toolStatus();
    },
    async build({targets}) {
      await ensure(); const project = await needProject();
      if (job) throw new Error('A build is already running.');
      if (targets !== undefined && (!Array.isArray(targets) || targets.some(t => !TARGETS.includes(t)))) throw new Error('Unknown installer target.');
      const controller = new AbortController();
      const view = {state: 'running', targets: {}, log: []};
      job = {controller, view};
      const onEvent = e => {
        if (e.type === 'target') view.targets[e.target] = {state: e.state, error: e.error, outputs: e.outputs, seconds: e.seconds, missingTool: e.missingTool};
        if (e.type === 'log') { view.log.push(e); if (view.log.length > 2000) view.log.splice(0, view.log.length - 2000); }
        emit({type: 'build', ...e});
      };
      const done = buildProject(project, {root: folder, platform, findTool, run, signature, elevated, onEvent}, {only: targets ?? null, signal: controller.signal})
        .then(receipt => { emit({type: 'build-done', receipt}); return receipt; }, error => { emit({type: 'build-done', error: error.message}); throw error; })
        .finally(() => { job = null; });
      job.done = done;
      done.catch(() => {});
      return {started: true};
    },
    async cancel() { if (!job) return {cancelled: false}; job.controller.abort(); return {cancelled: true}; },
    async test({target}) {
      await ensure(); const project = await needProject();
      if (platform !== 'win32') throw new Error('The install test runs on Windows only.');
      if (!['inno', 'nsis', 'msi'].includes(target)) throw new Error('Pick an Inno Setup, NSIS or MSI installer to test.');
      const installer = path.join(folder, project.output, project.product.version, outputNames(project)[target]);
      if (!(await exists(installer))) throw new Error('Build this target first.');
      const dir = path.join(env.LOCALAPPDATA || dataDir, 'InstallerTest-' + randomUUID().slice(0, 8));
      const result = parseInstallTest(await powershell(installTestScript(project, target, installer, dir), {timeoutMs: 10 * 60 * 1000}));
      return {target, ...result};
    },
    async importProject({text}) { await ensure(); needFolder(); if (await loadProject()) throw new Error('This folder already has an installer project. Export it first if you want to keep it.'); await writeJson(projectPath(), importProject(text)); return handlers.status(); },
    async previewScript({kind, text}) { const r = fromInstallerScript(kind, text, {randomUUID}); return {kind, project: r.project, kept: r.kept, lost: r.lost}; },
    async createFromScript({kind, text}) {
      await ensure(); needFolder();
      if (await loadProject()) throw new Error('This folder already has an installer project. Export it first if you want to keep it.');
      const r = fromInstallerScript(kind, text, {randomUUID});
      await writeJson(projectPath(), r.project);
      return {...(await handlers.status()), converted: {kept: r.kept, lost: r.lost}};
    },
    async exportProject() { await ensure(); return {text: exportProject(await needProject()), name: PROJECT_FILE}; }
  };
  return {
    async dispatch(action, payload) { const p = exact(action, payload); return handlers[action](p); },
    get running() { return !!job; },
    waitForBuild: () => job?.done ?? Promise.resolve(null)
  };
}
