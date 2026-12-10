import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createLineRunner} from './installer-builder-host.js';
import {createApiMachineService, API_ACTIONS} from '../features/api-machine/service.js';

/** Host actions on top of the service: file pickers for imports, data files and exports. */
export const API_MACHINE_ACTIONS = Object.freeze([...API_ACTIONS, 'chooseImport', 'chooseData', 'saveExport', 'openLog', 'chooseProto', 'events']);
/**
 * What a paired browser page may ask for. Desktop file dialogs, the capture proxy, container runs and SSH runs stay in
 * the desktop app, so a page can never open a listener, start a container or reach an SSH host on this PC.
 */
export const API_MACHINE_BROWSER_ACTIONS = Object.freeze([...API_ACTIONS.filter(action => !['proxyStart', 'proxyStop', 'proxySave', 'containerRun', 'sshRun'].includes(action)), 'events']);
const MAX_FILE = 20 * 1024 * 1024;

const ENGINE_DIR = fileURLToPath(new URL('../features/api-machine/', import.meta.url));
const RUN_SCRIPT = fileURLToPath(new URL('../../scripts/api-machine-run.mjs', import.meta.url));

/**
 * Container runs mount real folders, and files inside the packaged app archive are not real folders, so the engine is
 * copied once per app version into the data folder before the first run.
 */
function containerDeps(dataDirectory) {
  const engineDir = path.join(dataDirectory, 'api-machine', 'engine', 'src');
  const scriptPath = path.join(dataDirectory, 'api-machine', 'engine', 'api-machine-run.mjs');
  const run = createLineRunner();
  let ready = null;
  return {
    engineDir, scriptPath, tmpDir: os.tmpdir(), logDir: path.join(dataDirectory, 'api-machine', 'logs'),
    exec: (file, args, {onLine, signal} = {}) => run(process.platform === 'win32' ? file + '.exe' : file, args, {onLine, signal, timeoutMs: 2 * 60 * 60 * 1000}).then(code => { if (code === null) onLine?.(file + ' did not start. Install the OpenSSH client (Windows Settings > Optional features).'); return code ?? 255; }),
    runDocker: (args, {onLine, signal} = {}) => run(process.platform === 'win32' ? 'docker.exe' : 'docker', args, {onLine, signal, timeoutMs: 2 * 60 * 60 * 1000}).then(code => { if (code === null) onLine?.('Docker did not start. Install Docker Desktop and make sure it is running.'); return code; }),
    prepare: () => ready ??= (async () => {
      await fs.rm(engineDir, {recursive: true, force: true});
      await fs.mkdir(engineDir, {recursive: true});
      for (const name of await fs.readdir(ENGINE_DIR)) if (name.endsWith('.js')) await fs.writeFile(path.join(engineDir, name), await fs.readFile(path.join(ENGINE_DIR, name)));
      // The runner script imports ../src/features/api-machine/*; inside the container the engine is mounted there.
      await fs.writeFile(scriptPath, await fs.readFile(RUN_SCRIPT));
    })().catch(error => { ready = null; throw error; })
  };
}

export function registerApiMachineFeature({dataDirectory, safeStorage, dialog, getWindow, openPath, emit = () => {}}) {
  const available = () => { if (!safeStorage?.isEncryptionAvailable?.()) throw new Error('Operating-system protected storage is unavailable, so secret values cannot be saved. Keep them as plain values or try again after signing in to Windows.'); };
  const service = createApiMachineService({
    dataDir: dataDirectory, randomUUID, emit: data => emit('api-machine', data),
    protect: text => { available(); return safeStorage.encryptString(text).toString('base64'); },
    unprotect: value => { available(); return safeStorage.decryptString(Buffer.from(value, 'base64')); },
    container: containerDeps(dataDirectory)
  });
  const readChosen = async (title, filters) => {
    const result = await dialog.showOpenDialog(getWindow(), {title, properties: ['openFile'], filters});
    if (result.canceled || !result.filePaths[0]) return null;
    const file = result.filePaths[0];
    if ((await fs.stat(file)).size > MAX_FILE) throw new Error('Choose a file under 20 MB.');
    return {name: path.basename(file), text: (await fs.readFile(file, 'utf8')).replace(/^﻿/, '')};
  };
  return {
    close: () => service.close(),
    async dispatch(action, payload = {}) {
      if (action === 'chooseImport') {
        const file = await readChosen('Import a collection, environment or API description', [{name: 'Postman, OpenAPI, HAR, Insomnia or cURL', extensions: ['json', 'har', 'txt', 'sh']}, {name: 'All files', extensions: ['*']}]);
        return file ? service.dispatch('import', file) : {chosen: false};
      }
      if (action === 'chooseProto') {
        const file = await readChosen('Load a .proto file', [{name: 'Protocol Buffers', extensions: ['proto']}]);
        return file ? service.dispatch('grpcLoad', file) : {chosen: false};
      }
      if (action === 'chooseData') {
        const file = await readChosen('Choose a data file for the run', [{name: 'CSV or JSON', extensions: ['csv', 'json']}]);
        return file ? {chosen: true, name: file.name, text: file.text} : {chosen: false};
      }
      if (action === 'saveExport') {
        const out = await service.dispatch('export', payload);
        const result = await dialog.showSaveDialog(getWindow(), {title: 'Export', defaultPath: out.name.replace(/[\\/:*?"<>|]/g, '-')});
        if (result.canceled || !result.filePath) return {saved: false};
        await fs.writeFile(result.filePath, out.text);
        return {saved: true, name: path.basename(result.filePath)};
      }
      if (action === 'openLog') {
        const jobs = await service.dispatch('containerJobs');
        const job = jobs.find(j => j.id === payload.jobId);
        if (!job?.logFile) throw new Error('That run has no log file yet.');
        const error = await openPath?.(job.logFile);
        if (error) throw new Error('The log file could not be opened: ' + error);
        return {opened: true};
      }
      return service.dispatch(action, payload);
    }
  };
}
