import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {createSiteBuilderService, SITE_ACTIONS} from '../features/site-builder/service.js';
import {createLineRunner} from './installer-builder-host.js';

export const SITE_BUILDER_ACTIONS = Object.freeze([...SITE_ACTIONS, 'chooseHtml', 'chooseProjectFile', 'saveProjectFile', 'saveGenerated', 'openLive']);

export function registerSiteBuilderFeature({dataDirectory, dialog, getWindow, openExternal, emit = () => {}}) {
  const run = createLineRunner();
  const exe = process.platform === 'win32' ? 'docker.exe' : 'docker';
  let dockerChecked = 0, dockerUp = false;
  const docker = {
    // `docker info` is checked at most every 30 seconds, so the targets list does not stall the page.
    available() { if (Date.now() - dockerChecked > 30000) { dockerChecked = Date.now(); dockerUp = spawnSync(exe, ['info', '--format', '{{.ServerVersion}}'], {timeout: 8000, windowsHide: true}).status === 0; } return dockerUp; },
    run: (args, {onLine} = {}) => run(exe, args, {onLine, timeoutMs: 30 * 60 * 1000}).then(code => code ?? 125)
  };
  const service = createSiteBuilderService({dataDir: dataDirectory, randomUUID, docker, emit: data => emit('site-builder', data)});
  const pick = async (title, filters) => { const r = await dialog.showOpenDialog(getWindow(), {title, properties: ['openFile'], filters}); if (r.canceled || !r.filePaths[0]) return null; const f = r.filePaths[0]; if ((await fs.stat(f)).size > 5 * 1024 * 1024) throw new Error('Choose a file under 5 MB.'); return {name: path.basename(f), text: await fs.readFile(f, 'utf8')}; };
  return {
    close: () => service.close(),
    async dispatch(action, payload = {}) {
      if (action === 'chooseHtml') { const f = await pick('Import an HTML page', [{name: 'HTML', extensions: ['html', 'htm']}]); return f ? service.dispatch('importHtml', {id: payload.id, html: f.text, name: f.name.replace(/\.html?$/i, ''), route: payload.route}) : {chosen: false}; }
      if (action === 'chooseProjectFile') { const f = await pick('Open a website project file', [{name: 'Website project', extensions: ['json']}]); return f ? service.dispatch('importProject', {text: f.text}) : {chosen: false}; }
      if (action === 'saveProjectFile') { const out = await service.dispatch('exportProject', {id: payload.id}); const r = await dialog.showSaveDialog(getWindow(), {title: 'Save the website project file', defaultPath: out.name}); if (r.canceled || !r.filePath) return {saved: false}; await fs.writeFile(r.filePath, out.text); return {saved: true}; }
      if (action === 'saveGenerated') {
        const r = await dialog.showOpenDialog(getWindow(), {title: 'Choose an empty folder for the generated website', properties: ['openDirectory', 'createDirectory']});
        if (r.canceled || !r.filePaths[0]) return {saved: false};
        const dir = r.filePaths[0];
        if ((await fs.readdir(dir)).length) throw new Error('Choose an empty folder, so no existing file is overwritten.');
        const {files} = await service.dispatch('generate', {id: payload.id});
        for (const [rel, text] of Object.entries(files)) { const f = path.join(dir, rel); await fs.mkdir(path.dirname(f), {recursive: true}); await fs.writeFile(f, text); }
        return {saved: true, files: Object.keys(files).length, folder: dir};
      }
      if (action === 'openLive') { const u = new URL(String(payload.url)); if (u.hostname !== '127.0.0.1' || u.protocol !== 'http:') throw new Error('Only local website addresses open from here.'); await openExternal(u.toString()); return {opened: true}; }
      return service.dispatch(action, payload);
    }
  };
}
