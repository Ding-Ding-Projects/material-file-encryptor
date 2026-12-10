// Runs a collection on another computer over SSH. A fresh folder is made under /tmp on that host, the engine and the
// job files are copied there with scp, the run uses Docker on the host when it has it (else its own node 18+), and the
// folder is deleted afterwards whatever happened. The output is kept in a local log file with secret values masked.
// Only key or agent sign-in is used (BatchMode): the app never types a password into ssh.
import fs from 'node:fs/promises';
import path from 'node:path';

const HOST = /^(?:[A-Za-z0-9._-]+@)?[A-Za-z0-9.-]+$|^(?:[A-Za-z0-9._-]+@)?\[[0-9A-Fa-f:]+\]$/;
export function sshTarget({host, port}) {
  if (typeof host !== 'string' || !HOST.test(host) || host.startsWith('-')) throw new Error('Type the host as name or user@name, without spaces.');
  if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) throw new Error('The SSH port must be from 1 to 65535.');
  return {host, port: port ?? 22};
}
export const sshArgs = (t, command) => ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15', '-p', String(t.port), t.host, '--', command];
export const scpArgs = (t, files, remoteDir) => ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15', '-P', String(t.port), '-r', ...files, t.host + ':' + remoteDir + '/'];

/** The shell command run on the host. Every value in it is fixed or a checked folder name, never project text. */
export function remoteCommand(dir, {useDocker, iterations, hasEnv, hasData, dataName, folderB64}) {
  if (!/^\/tmp\/mfe-api-run-[a-f0-9]{8}$/.test(dir)) throw new Error('Unexpected remote folder.');
  const run = ['scripts/api-machine-run.mjs', 'run', 'job/collection.json', ...(hasEnv ? ['-e', 'job/environment.json'] : []), ...(hasData ? ['-d', 'job/' + dataName] : []), ...(iterations ? ['-n', String(iterations)] : [])].join(' ') + (folderB64 ? ' --folder "$(printf %s ' + folderB64 + ' | base64 -d)"' : '');
  const inner = useDocker ? 'docker run --rm --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges --memory 512m -v "$D:/engine:ro" -w /engine node:22-alpine node ' + run : 'node ' + run;
  return 'D=' + dir + '; cd "$D" || exit 125; trap \'rm -rf "$D"\' EXIT; ' + inner;
}

/** deps: {exec(file, args, {onLine, signal}) -> exit code, engineDir, scriptPath, tmpDir, logDir, randomUUID, scrub, onLine, signal} */
export async function runOverSsh({host, port, mode = 'auto', collection, environment, data, dataName = 'data.csv', iterations, folder}, deps) {
  const t = sshTarget({host, port});
  const id = deps.randomUUID().replace(/-/g, '').slice(0, 8), dir = '/tmp/mfe-api-run-' + id;
  const local = await fs.mkdtemp(path.join(deps.tmpDir, 'api-ssh-'));
  const logFile = path.join(deps.logDir, 'ssh-run-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + id + '.log');
  const lines = [];
  const log = line => { const safe = deps.scrub ? deps.scrub(line) : line; lines.push(safe); deps.onLine?.(safe); };
  try {
    await fs.mkdir(deps.logDir, {recursive: true});
    const job = path.join(local, 'job'), scripts = path.join(local, 'scripts'), engine = path.join(local, 'src', 'features', 'api-machine');
    await Promise.all([fs.mkdir(job, {recursive: true}), fs.mkdir(scripts, {recursive: true}), fs.mkdir(engine, {recursive: true})]);
    for (const name of await fs.readdir(deps.engineDir)) if (name.endsWith('.js')) await fs.copyFile(path.join(deps.engineDir, name), path.join(engine, name));
    await fs.copyFile(deps.scriptPath, path.join(scripts, 'api-machine-run.mjs'));
    await fs.writeFile(path.join(job, 'collection.json'), JSON.stringify(collection));
    if (environment) await fs.writeFile(path.join(job, 'environment.json'), JSON.stringify(environment));
    const safeData = String(dataName).replace(/[^A-Za-z0-9._-]/g, '_');
    if (data) await fs.writeFile(path.join(job, safeData), data);
    log('Connecting to ' + t.host + ' over SSH (key or agent sign-in only).');
    let code = await deps.exec('ssh', sshArgs(t, 'mkdir -m 700 ' + dir + ' && (command -v docker >/dev/null && docker info >/dev/null 2>&1 && echo HAS_DOCKER; command -v node >/dev/null && node -e "process.exit(+process.versions.node.split(\'.\')[0] < 18)" && echo HAS_NODE; true)'), {onLine: l => { if (/^HAS_(DOCKER|NODE)$/.test(l)) lines.push(l); else log(l); }, signal: deps.signal});
    if (code !== 0) { log(code === 255 ? 'SSH could not connect or sign in. Check the host and that your key is loaded.' : 'The host refused to make the run folder.'); return {code: code ?? 255, logFile, lines}; }
    const hasDocker = lines.includes('HAS_DOCKER'), hasNode = lines.includes('HAS_NODE');
    const useDocker = mode === 'docker' || (mode === 'auto' && hasDocker);
    if (useDocker && !hasDocker) { log('Docker is not running on ' + t.host + '.'); await deps.exec('ssh', sshArgs(t, 'rm -rf ' + dir), {}); return {code: 125, logFile, lines}; }
    if (!useDocker && !hasNode) { log(t.host + ' has neither a running Docker nor Node.js 18 or newer, so the run cannot start there.'); await deps.exec('ssh', sshArgs(t, 'rm -rf ' + dir), {}); return {code: 125, logFile, lines}; }
    log((useDocker ? 'Running in a disposable node:22-alpine container' : 'Running with Node.js') + ' on ' + t.host + ' in ' + dir + '.');
    code = await deps.exec('scp', scpArgs(t, [job, scripts, path.join(local, 'src')], dir), {onLine: log, signal: deps.signal});
    if (code !== 0) { log('Copying the files to the host failed.'); await deps.exec('ssh', sshArgs(t, 'rm -rf ' + dir), {}); return {code: code ?? 255, logFile, lines}; }
    code = await deps.exec('ssh', sshArgs(t, remoteCommand(dir, {useDocker, iterations, hasEnv: !!environment, hasData: !!data, dataName: safeData, folderB64: folder ? Buffer.from(folder).toString('base64') : ''})), {onLine: log, signal: deps.signal});
    if (deps.signal?.aborted) { await deps.exec('ssh', sshArgs(t, 'rm -rf ' + dir), {}); log('Cancelled; the run folder on the host was removed.'); }
    log('Exit code ' + code + '. The run folder on ' + t.host + ' was removed.');
    return {code, logFile, lines};
  } finally {
    await fs.writeFile(logFile, lines.filter(l => !/^HAS_/.test(l)).join('\n') + '\n').catch(() => {});
    await fs.rm(local, {recursive: true, force: true});
  }
}
