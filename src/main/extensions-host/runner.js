import {spawn} from 'node:child_process';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {ANSWER_LIMITS, assertNoSensitive, validateAnswer} from './permissions.js';

export const PROTOCOL = 'mfe-extension/1';
const STDERR_LIMIT = 8 * 1024;
const KILL_GRACE_MS = 1500;

/** Environment variables an extension may see. Everything else, including any token the app's own process holds, is dropped. */
const ENV_ALLOW = ['PATH', 'Path', 'PATHEXT', 'SystemRoot', 'SYSTEMROOT', 'WINDIR', 'windir', 'COMSPEC', 'ComSpec', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'LC_ALL', 'HOME', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA', 'PROCESSOR_ARCHITECTURE', 'NUMBER_OF_PROCESSORS', 'PSModulePath'];
export function extensionEnvironment(source = process.env, extra = {}) {
  const env = {};
  for (const key of ENV_ALLOW) if (typeof source[key] === 'string') env[key] = source[key];
  return {...env, ...extra, MFE_EXTENSION_PROTOCOL: PROTOCOL};
}

/** The program and arguments that run an extension entry with its declared runtime. */
export function commandFor(manifest, folder, {platform = process.platform, nodePath = process.execPath} = {}) {
  const entry = path.join(folder, ...manifest.entry.split('/'));
  const relative = path.relative(folder, entry);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('The extension entry is outside its folder.');
  switch (manifest.runtime) {
    case 'node': return {file: nodePath, args: [entry], env: {ELECTRON_RUN_AS_NODE: '1'}};
    case 'powershell':
      if (platform !== 'win32') throw new Error('Windows PowerShell extensions run on Windows only.');
      return {file: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', entry], env: {}};
    case 'python': return {file: platform === 'win32' ? 'py' : 'python3', args: platform === 'win32' ? ['-3', entry] : [entry], env: {PYTHONIOENCODING: 'utf-8'}};
    case 'executable': return {file: entry, args: [], env: {}};
    default: throw new Error('Unknown runtime.');
  }
}

/**
 * Runs one extension request: start the program, write one JSON line, read one JSON answer, stop it. The run is bounded by the
 * manifest's time limit and by the answer size limit; either breach kills the process (and on Windows its child tree) and becomes
 * a plain failure that names the extension. The program starts in its own folder with a scrubbed environment.
 */
export async function runExtension({manifest, folder, event, action = null, context, granted, language = 'en', spawnImpl = spawn, platform = process.platform, nodePath = process.execPath, env = process.env, now = () => Date.now()}) {
  const requestId = randomUUID();
  const request = {protocol: PROTOCOL, requestId, extension: {id: manifest.id, version: manifest.version}, event, action, context, permissions: [...granted], language, deadlineMs: manifest.timeoutMs};
  assertNoSensitive(request, 'request');
  const command = commandFor(manifest, folder, {platform, nodePath});
  const started = now();
  const outcome = await new Promise(resolve => {
    let child;
    try { child = spawnImpl(command.file, command.args, {cwd: folder, env: extensionEnvironment(env, command.env), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, shell: false}); }
    catch (error) { resolve({kind: 'spawn', detail: error.message}); return; }
    let stdout = Buffer.alloc(0), stderr = '', settled = false, killedFor = null;
    const finish = value => { if (settled) return; settled = true; clearTimeout(timer); resolve(value); };
    const kill = reason => {
      if (killedFor) return; killedFor = reason;
      try {
        if (platform === 'win32' && child.pid) spawnImpl('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], {windowsHide: true, stdio: 'ignore'});
        else child.kill('SIGTERM');
      } catch { /* the process may already be gone */ }
      setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, KILL_GRACE_MS).unref?.();
    };
    const timer = setTimeout(() => kill('timeout'), manifest.timeoutMs);
    child.on('error', error => finish({kind: 'spawn', detail: error.code === 'ENOENT' ? `The ${manifest.runtime} runtime was not found.` : error.message}));
    child.stdout.on('data', chunk => {
      stdout = Buffer.concat([stdout, chunk]);
      if (stdout.length > ANSWER_LIMITS.maxAnswerBytes) { stdout = stdout.subarray(0, ANSWER_LIMITS.maxAnswerBytes + 1); kill('size'); }
    });
    child.stderr.on('data', chunk => { if (stderr.length < STDERR_LIMIT) stderr += chunk.toString('utf8').slice(0, STDERR_LIMIT - stderr.length); });
    child.stdin.on('error', () => {});
    child.on('close', (code, signal) => finish({kind: killedFor ?? 'exit', code, signal, stdout, stderr}));
    child.stdin.end(JSON.stringify(request) + '\n');
  });
  const durationMs = now() - started;
  const name = manifest.name;
  const failure = reason => ({ok: false, status: 'failed', reason: `${name}: ${reason}`, durationMs, stderr: outcome.stderr?.trim().slice(-500) || undefined});
  if (outcome.kind === 'spawn') return failure(`could not start (${outcome.detail}).`);
  if (outcome.kind === 'timeout') return {...failure(`stopped after ${Math.round(manifest.timeoutMs / 1000)} seconds without answering.`), status: 'timeout'};
  if (outcome.kind === 'size') return {...failure(`its answer was larger than ${ANSWER_LIMITS.maxAnswerBytes / 1024} KB, so it was stopped and ignored.`), status: 'too-large'};
  const raw = outcome.stdout.toString('utf8').trim();
  if (!raw) return failure(outcome.code === 0 ? 'finished without an answer.' : `exited with code ${outcome.code} without an answer.`);
  const line = raw.split(/\r?\n/).filter(Boolean).pop();
  let parsed;
  try { parsed = JSON.parse(line); } catch { return failure('its answer was not valid JSON.'); }
  let answer;
  try { answer = validateAnswer(parsed, {requestId, granted}); } catch (error) { return {...failure(error.message), status: 'refused'}; }
  return {ok: answer.ok, status: answer.ok ? 'done' : 'reported-failure', answer, reason: answer.ok ? undefined : `${name}: ${answer.error ?? answer.message ?? 'reported a failure.'}`, durationMs, exitCode: outcome.code};
}
