import {execFile, spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createVmManagerService, VM_ACTIONS} from '../features/vm-manager/service.js';

export {VM_ACTIONS} from '../features/vm-manager/service.js';

/**
 * Runs one encoded PowerShell command. An elevated run goes through Start-Process -Verb RunAs, so the person answers Windows'
 * own administrator prompt; a declined prompt is reported as cancelled, never as success.
 */
export function createPowerShellRunner({execFileImpl = execFile, readFile = fs.readFile, rm = fs.rm} = {}) {
  const exec = (file, args, options) => new Promise((resolve, reject) => execFileImpl(file, args, options, (error, stdout, stderr) => error ? reject(Object.assign(error, {stdout, stderr})) : resolve({stdout, stderr})));
  return {
    async run(encoded, {elevated = false, resultFile = null, timeoutMs = 60000} = {}) {
      if (!/^[A-Za-z0-9+/=]+$/.test(encoded)) throw new Error('The encoded command is invalid.');
      const base = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded];
      if (!elevated) return (await exec('powershell.exe', base, {windowsHide: true, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024})).stdout;
      if (!resultFile) throw new Error('An elevated run needs a result file.');
      try { await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList @(" + base.map(item => "'" + item + "'").join(',') + ')'], {windowsHide: true, timeout: timeoutMs}); }
      catch (error) {
        if (/canceled by the user|cancelled by the user|1223/i.test(String(error.stderr || '') + String(error.message || ''))) throw Object.assign(new Error('Administrator approval was not given. Nothing was changed.'), {cancelled: true});
        throw error;
      }
      try { return await readFile(resultFile, 'utf8'); }
      catch { throw new Error('The administrator step finished without a result, so it is reported as incomplete.'); }
      finally { await rm(resultFile, {force: true}).catch(() => {}); }
    }
  };
}

/** Guest credentials, encrypted with the operating system's protected storage. Only this file holds them. */
export function createCredentialVault({directory, safeStorage}) {
  const file = path.join(directory, 'guest-credentials.json');
  const available = () => { if (!safeStorage?.isEncryptionAvailable?.()) throw new Error('Operating-system protected storage is unavailable, so the credential was not saved.'); };
  const read = async () => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) { if (error.code === 'ENOENT') return {}; throw error; } };
  let tail = Promise.resolve();
  const write = data => { tail = tail.catch(() => {}).then(async () => { await fs.mkdir(directory, {recursive: true}); const temporary = file + '.' + randomUUID() + '.tmp'; await fs.writeFile(temporary, JSON.stringify(data), {mode: 0o600}); await fs.rename(temporary, file); }); return tail; };
  return {
    async save(id, secret) { available(); const data = await read(); data[id] = safeStorage.encryptString(secret).toString('base64'); await write(data); },
    async read(id) { available(); const data = await read(); return data[id] ? safeStorage.decryptString(Buffer.from(data[id], 'base64')) : null; },
    async remove(id) { const data = await read(); delete data[id]; await write(data); }
  };
}

/**
 * Main-process registration for the `vm-manager` feature. Commands run with execFile (no shell).
 */
export function registerVmManagerFeature({dataDirectory, safeStorage, emit = () => {}, platform = process.platform}) {
  const resultDirectory = path.join(dataDirectory, 'virtual-machines');
  const runner = createPowerShellRunner();
  const runCli = (file, args, {timeoutMs = 120000, signal} = {}) => new Promise((resolve, reject) => {
    execFile(file, args, {windowsHide: true, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024, signal}, (error, stdout, stderr) => {
      if (error) reject(Object.assign(new Error(`${path.basename(file)} ${args[0] === '-T' ? args[2] : args[0]} failed: ${String(stderr || error.message).trim().slice(0, 400)}`), {stdout, stderr}));
      else resolve({stdout, stderr});
    });
  });
  const powershell = async (encoded, options) => {
    await fs.mkdir(resultDirectory, {recursive: true});
    return runner.run(encoded, options);
  };
  const launch = async (file, args) => { const child = spawn(file, args, {detached: true, stdio: 'ignore', windowsHide: false}); child.unref(); };
  return createVmManagerService({platform, dataDirectory, runCli, powershell, vault: createCredentialVault({directory: resultDirectory, safeStorage}), launch, emit: data => emit('vm-manager', data)});
}

export const VM_MANAGER_FEATURE = Object.freeze({feature: 'vm-manager', actions: VM_ACTIONS, passiveReads: ['vm-manager:catalog', 'vm-manager:guests', 'vm-manager:jobs', 'vm-manager:capabilities', 'vm-manager:organizer']});
