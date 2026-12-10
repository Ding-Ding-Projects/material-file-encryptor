// Runs a collection in a disposable container: the collection, environment and data go into a fresh temporary folder
// mounted read-only, the app's own runner runs inside node:22-alpine with --rm, and the full output is written to a
// log file that is kept. The container is removed when the run ends or is cancelled.
import fs from 'node:fs/promises';
import path from 'node:path';

export const CONTAINER_IMAGE = 'node:22-alpine';

/** docker arguments for one run. `workDir` holds the job files; `engineDir` is the app's api-machine folder. */
export function containerArgs({name, workDir, engineDir, scriptPath, network = 'bridge', iterations, folder, hasEnv, hasData, dataName}) {
  const args = ['run', '--rm', '--name', name, '--network', network, '--read-only', '--tmpfs', '/tmp', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--pids-limit', '256', '--memory', '512m',
    '-v', workDir + ':/job:ro', '-v', engineDir + ':/engine/src/features/api-machine:ro', '-v', scriptPath + ':/engine/scripts/api-machine-run.mjs:ro', '-w', '/engine', CONTAINER_IMAGE,
    'node', 'scripts/api-machine-run.mjs', 'run', '/job/collection.json'];
  if (hasEnv) args.push('-e', '/job/environment.json');
  if (hasData) args.push('-d', '/job/' + dataName);
  if (iterations) args.push('-n', String(iterations));
  if (folder) args.push('--folder', folder);
  return args;
}

/** deps: {runDocker(args, {onLine, signal}) -> exit code, scrub(line) masks secret values before a line is logged, tmpDir, logDir, engineDir, scriptPath, randomUUID} */
export async function runInContainer({collection, environment, data, dataName = 'data.csv', iterations, folder, network}, deps) {
  const id = deps.randomUUID().slice(0, 8);
  const workDir = await fs.mkdtemp(path.join(deps.tmpDir, 'api-run-'));
  const logFile = path.join(deps.logDir, 'container-run-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + id + '.log');
  await fs.mkdir(deps.logDir, {recursive: true});
  const lines = [];
  const log = line => { const safe = deps.scrub ? deps.scrub(line) : line; lines.push(safe); deps.onLine?.(safe); };
  try {
    await fs.writeFile(path.join(workDir, 'collection.json'), JSON.stringify(collection));
    if (environment) await fs.writeFile(path.join(workDir, 'environment.json'), JSON.stringify(environment));
    const safeData = String(dataName).replace(/[^A-Za-z0-9._-]/g, '_');
    if (data) await fs.writeFile(path.join(workDir, safeData), data);
    const name = 'mfe-api-run-' + id;
    log('Container ' + name + ' from ' + CONTAINER_IMAGE + ', removed when the run ends.');
    const code = await deps.runDocker(containerArgs({name, workDir, engineDir: deps.engineDir, scriptPath: deps.scriptPath, network, iterations, folder, hasEnv: !!environment, hasData: !!data, dataName: safeData}), {onLine: log, signal: deps.signal});
    if (deps.signal?.aborted) { await deps.runDocker(['rm', '--force', name], {}).catch(() => {}); log('Cancelled; the container was removed.'); }
    log('Exit code ' + code + (code === 0 ? ' (every request and test passed)' : code === 1 ? ' (a request or test failed)' : code === 125 ? ' (Docker could not start the container)' : ''));
    return {code, logFile, lines};
  } finally {
    await fs.writeFile(logFile, lines.join('\n') + '\n').catch(() => {});
    await fs.rm(workDir, {recursive: true, force: true});
  }
}
