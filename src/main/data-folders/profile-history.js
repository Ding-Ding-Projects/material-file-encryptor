import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';

/**
 * Local history for the profile folder (and the save folder): the folder is a local Git repository, settled changes
 * are recorded as commits at safe points on a background worker, and nothing is ever sent anywhere (no remote is configured
 * here). Caches, locks, logs and rebuildable data are kept out by a managed block in the repository's own ignore file.
 */
export const IGNORE_BEGIN = '# BEGIN material-file-encryptor managed ignore';
export const IGNORE_END = '# END material-file-encryptor managed ignore';
export const PROFILE_IGNORE = Object.freeze([
  '# Caches and rebuildable data',
  'Cache/', 'Code Cache/', 'GPUCache/', 'DawnCache/', 'DawnGraphiteCache/', 'DawnWebGPUCache/', 'GrShaderCache/', 'ShaderCache/', 'Service Worker/CacheStorage/',
  'Crashpad/', 'blob_storage/', 'Network/', 'Session Storage/', 'Shared Dictionary/', 'VaultCaches/', 'VaultImages/', 'EncryptedCache/', 'RegistrySync/hub-restore/',
  '# Encrypted drive data lives in its own folders and is not profile history',
  'Drives/',
  '# Locks, logs, crash dumps and temporary files',
  '*.lock', 'lockfile', 'Singleton*', '*.log', '*.log.old', '*.dmp', '*.tmp', '*.temp', 'Temp/', 'logs/', '.agent/', '.write-check-*',
]);
export const SAVE_IGNORE = Object.freeze(['# Temporary files', '*.tmp', '*.temp', '*.lock', '.write-check-*']);

const IDENTITY = ['-c', 'user.name=Material File Encryptor', '-c', 'user.email=profile-history@localhost'];
const SAFE = ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false', '-c', 'gc.auto=0', '-c', 'core.autocrlf=false', '-c', 'core.fsmonitor=false', '-c', 'core.safecrlf=false', '-c', 'init.defaultBranch=main', '-c', 'init.templateDir='];

export function managedIgnoreBlock(lines) { return [IGNORE_BEGIN, ...lines, IGNORE_END].join('\n'); }

/** Replaces the managed block and keeps every line the person (or anything else) added around it. */
export function mergeIgnore(existing, lines) {
  const block = managedIgnoreBlock(lines);
  const text = String(existing || '').replace(/\r\n/g, '\n');
  const begin = text.indexOf(IGNORE_BEGIN), end = text.indexOf(IGNORE_END);
  if (begin !== -1 && end > begin) return `${text.slice(0, begin)}${block}${text.slice(end + IGNORE_END.length)}`.replace(/\n*$/, '\n');
  return `${text.replace(/\n*$/, text ? '\n\n' : '')}${block}\n`;
}

export function createGitRunner({resolveGit, spawnChild = spawn, timeoutMs = 60000}) {
  return function run(args, {cwd}) {
    return new Promise(async (resolve, reject) => {
      let executable;
      try { executable = await resolveGit(); } catch (error) { reject(Object.assign(new Error('Git is not available.'), {code: 'GIT_UNAVAILABLE', cause: error})); return; }
      let output = '', failure = '';
      const child = spawnChild(executable, [...SAFE, ...IDENTITY, ...args], {cwd, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0'}});
      const timer = setTimeout(() => { child.kill(); }, timeoutMs);
      child.stdout.on('data', chunk => { if (output.length < 65536) output += chunk; });
      child.stderr.on('data', chunk => { if (failure.length < 4096) failure += chunk; });
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('close', code => { clearTimeout(timer); code === 0 ? resolve(output.trim()) : reject(Object.assign(new Error(failure.trim() || `git exited with ${code}`), {code: 'GIT_FAILED'})); });
    });
  };
}

/** Initialises the folder as a local repository when it is not one, reusing an existing one without touching its history. */
export async function ensureRepository({folder, run, ignoreLines, fsApi = fs}) {
  let existing = false;
  try { existing = (await fsApi.stat(path.join(folder, '.git'))).isDirectory(); } catch { /* not a repository yet */ }
  if (!existing) await run(['init', '--quiet'], {cwd: folder});
  const ignoreFile = path.join(folder, '.gitignore');
  let current = '';
  try { current = await fsApi.readFile(ignoreFile, 'utf8'); } catch { /* no ignore file yet */ }
  const merged = mergeIgnore(current, ignoreLines);
  if (merged !== current.replace(/\r\n/g, '\n')) await fsApi.writeFile(ignoreFile, merged, 'utf8');
  return {initialised: !existing};
}

/** One settled-change commit. Returns {committed:false} when nothing changed. Never rewrites history. */
export async function recordSettledChange({folder, run, reason = 'settled change', ignoreLines}) {
  await ensureRepository({folder, run, ignoreLines});
  await run(['add', '--all'], {cwd: folder});
  const staged = await run(['status', '--porcelain'], {cwd: folder});
  if (!staged) return {committed: false};
  await run(['commit', '--quiet', '-m', `Profile change: ${String(reason).replace(/[\r\n]+/g, ' ').slice(0, 120)}`], {cwd: folder});
  return {committed: true, head: await run(['rev-parse', 'HEAD'], {cwd: folder})};
}

/**
 * Debounced, single-flight, never throwing. The person's own action only calls note(); the commit happens later on
 * the main process's idle time, and a failure becomes a status the Settings page can show, never a failed save.
 */
export function createSettledRecorder({record, delayMs = 20000, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now}) {
  let timer = null, running = null, again = false, reason = 'settled change';
  const status = {lastAt: null, lastOk: null, lastError: null, lastHead: null, pending: false};
  async function execute() {
    if (running) { again = true; return running; }
    status.pending = false;
    running = (async () => {
      try { const result = await record(reason); status.lastOk = true; status.lastError = null; if (result?.head) status.lastHead = result.head; }
      catch (error) { status.lastOk = false; status.lastError = String(error?.code || error?.message || 'FAILED'); }
      status.lastAt = now();
    })();
    try { await running; } finally { running = null; }
    if (again) { again = false; return execute(); }
  }
  return {
    status,
    note(why) { if (why) reason = why; status.pending = true; if (timer) clearTimer(timer); timer = setTimer(() => { timer = null; void execute(); }, delayMs); timer?.unref?.(); },
    async flush(why) { if (why) reason = why; if (timer) { clearTimer(timer); timer = null; } return execute(); },
    cancel() { if (timer) { clearTimer(timer); timer = null; } status.pending = false; },
  };
}
