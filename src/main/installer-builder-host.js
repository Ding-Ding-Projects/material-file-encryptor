import {spawn} from 'node:child_process';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createPowerShellRunner} from './vm-manager-host.js';
import {createInstallerBuilderService, INSTALLER_ACTIONS} from '../features/installer-builder/service.js';

/** Host-only actions on top of the service: folder and file pickers and opening the output folder. */
export const INSTALLER_BUILDER_ACTIONS = Object.freeze([...INSTALLER_ACTIONS, 'chooseFolder', 'openOutput', 'saveExport', 'chooseImport']);

/** Runs a build tool with no shell, passing each output line on. Cancelling kills the tool. */
export function createLineRunner({spawnProcess = spawn} = {}) {
  return (file, args, {cwd, onLine = () => {}, signal, timeoutMs = 60 * 60 * 1000} = {}) => new Promise(resolve => {
    let child, settled = false, carry = '';
    const done = code => { if (settled) return; settled = true; clearTimeout(timer); signal?.removeEventListener?.('abort', abort); if (carry) onLine(carry); resolve(code); };
    const abort = () => { try { child?.kill(); } catch { /* gone */ } done(null); };
    const timer = setTimeout(abort, timeoutMs);
    try { child = spawnProcess(file, args, {cwd, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']}); }
    catch (error) { onLine(error.message); done(null); return; }
    signal?.addEventListener?.('abort', abort, {once: true});
    const feed = chunk => { const text = carry + chunk.toString('utf8'); const lines = text.split(/\r?\n/); carry = lines.pop(); lines.filter(Boolean).forEach(line => onLine(line.slice(0, 2000))); };
    child.stdout.on('data', feed); child.stderr.on('data', feed);
    child.once('error', error => { onLine(error.message); done(null); });
    child.once('close', code => done(code));
  });
}

const encode = script => Buffer.from("$ProgressPreference='SilentlyContinue';" + script, 'utf16le').toString('base64');

export function registerInstallerBuilderFeature({dataDirectory, dialog, getWindow, openPath, emit = () => {}, platform = process.platform, env = process.env}) {
  const runner = createPowerShellRunner();
  const powershell = (script, {timeoutMs = 120000} = {}) => runner.run(encode(script), {timeoutMs});
  const signature = async file => String(await powershell('(Get-AuthenticodeSignature -LiteralPath ' + "'" + file.replace(/'/g, "''") + "'" + ').Status.ToString()')).trim();
  const service = createInstallerBuilderService({dataDir: dataDirectory, platform, env, randomUUID, emit: data => emit('installer-builder', data), run: createLineRunner(), powershell, signature});
  const status = () => service.dispatch('status', {});
  return {
    get running() { return service.running; },
    async dispatch(action, payload = {}) {
      if (action === 'chooseFolder') {
        const result = await dialog.showOpenDialog(getWindow(), {title: 'Choose the app folder to build installers for', properties: ['openDirectory']});
        return result.canceled || !result.filePaths[0] ? status() : service.dispatch('open', {folder: result.filePaths[0]});
      }
      if (action === 'openOutput') {
        const s = await status();
        if (!s.project) throw new Error('Create a project first.');
        const error = await openPath(path.join(s.folder, s.project.output, s.project.product.version));
        if (error) throw new Error('The output folder does not exist yet. Build first.');
        return {opened: true};
      }
      if (action === 'saveExport') {
        const {text, name} = await service.dispatch('exportProject', {});
        const result = await dialog.showSaveDialog(getWindow(), {title: 'Export the installer project', defaultPath: name, filters: [{name: 'Installer project', extensions: ['json']}]});
        if (result.canceled || !result.filePath) return {saved: false};
        await (await import('node:fs/promises')).writeFile(result.filePath, text);
        return {saved: true};
      }
      if (action === 'chooseImport') {
        const result = await dialog.showOpenDialog(getWindow(), {title: 'Import an installer project', properties: ['openFile'], filters: [{name: 'Installer project', extensions: ['json']}]});
        if (result.canceled || !result.filePaths[0]) return status();
        const text = await (await import('node:fs/promises')).readFile(result.filePaths[0], 'utf8');
        return service.dispatch('importProject', {text});
      }
      return service.dispatch(action, payload);
    }
  };
}
