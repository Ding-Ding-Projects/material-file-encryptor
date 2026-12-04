import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {splitPath, comparable} from './path-value.js';
import {stableBinDirectory, launcherPath, LAUNCHER_MARKER, COMMAND_NAME} from './launcher.js';

/**
 * Evidence that the installed command is on PATH, read from the real machine after install, update or uninstall.
 * evaluatePathProof() is pure: it takes the per-user PATH value, the launcher file and the output of running the command
 * from a new terminal, and returns one verdict per contract clause. collectPathProof() gathers those facts on Windows.
 * It never writes the registry and never elevates; it only reads and runs the command in a fresh cmd.exe.
 */
export const PROOF_PHASES = Object.freeze(['install', 'update', 'uninstall']);

export function evaluatePathProof({phase, pathValue, before = null, localAppData, env = {}, launcherText = null, run = null}) {
  if (!PROOF_PHASES.includes(phase)) throw new Error('Unknown proof phase.');
  const binDirectory = stableBinDirectory(localAppData);
  const own = comparable(binDirectory, env);
  const segments = splitPath(pathValue ?? '');
  const ours = segments.filter(segment => segment.trim() !== '' && comparable(segment, env) === own).length;
  const others = segments.filter(segment => segment.trim() === '' || comparable(segment, env) !== own);
  const launcherOurs = typeof launcherText === 'string' && launcherText.split(/\r?\n/).slice(0, 3).includes(LAUNCHER_MARKER);
  const checks = [];
  const add = (id, pass, detail) => checks.push({id, pass: pass === null ? null : Boolean(pass), detail});
  if (phase === 'uninstall') {
    add('entry-removed', ours === 0, `${ours} entr${ours === 1 ? 'y' : 'ies'} for ${binDirectory} remain.`);
    add('launcher-removed', launcherText === null, launcherText === null ? 'The launcher file is gone.' : 'The launcher file is still there.');
    add('command-gone', run ? run.status !== 0 : null, run ? `A new terminal exited with ${run.status}.` : 'Not run.');
  } else {
    add('single-entry', ours === 1, `${ours} entr${ours === 1 ? 'y' : 'ies'} for ${binDirectory}.`);
    add('entry-last', ours === 1 && comparable(segments.filter(segment => segment.trim() !== '').at(-1) ?? '', env) === own, 'The entry sits after every other entry, so an existing command keeps winning.');
    add('launcher-ours', launcherOurs, launcherOurs ? `${launcherPath(binDirectory)} carries the launcher marker.` : 'The launcher is missing or belongs to something else.');
    add('command-runs', run ? run.status === 0 : null, run ? `A new terminal ran ${COMMAND_NAME} and it exited with ${run.status}.` : 'Not run.');
  }
  if (before !== null) {
    const kept = splitPath(before).filter(segment => segment.trim() === '' || comparable(segment, env) !== own);
    add('others-untouched', kept.length === others.length && kept.every((segment, index) => segment === others[index]), 'Every other PATH entry is identical, in the same order.');
  }
  const decided = checks.filter(check => check.pass !== null);
  return {phase, binDirectory, checks, verdict: decided.length === checks.length && decided.every(check => check.pass) ? 'passed' : decided.some(check => !check.pass) ? 'failed' : 'incomplete'};
}

/** Reads the facts on a real Windows machine. On other systems it reports that the proof cannot be collected here. */
export function collectPathProof({phase, before = null, adapter, fsApi, env = process.env, run = spawnSync, args = ['--version']}) {
  if (process.platform !== 'win32') return {phase, verdict: 'unavailable', reason: 'WINDOWS_REQUIRED', checks: []};
  const localAppData = env.LOCALAPPDATA;
  const stored = adapter.read();
  let launcherText = null;
  try { launcherText = fsApi.readFileSync(launcherPath(stableBinDirectory(localAppData)), 'utf8'); } catch { launcherText = null; }
  // A new terminal: cmd.exe started with the PATH the registry now holds, as a freshly opened window would get it.
  const systemPath = env.SystemRoot ? path.win32.join(env.SystemRoot, 'System32') : 'C:\\Windows\\System32';
  const fresh = {...env, PATH: [systemPath, stored?.value ?? ''].filter(Boolean).join(';')};
  const result = run(path.win32.join(systemPath, 'cmd.exe'), ['/d', '/s', '/c', [COMMAND_NAME, ...args].join(' ')], {env: fresh, windowsHide: true, timeout: 30000, encoding: 'utf8'});
  return evaluatePathProof({phase, pathValue: stored?.value ?? '', before, localAppData, env, launcherText, run: {status: result.status ?? -1}});
}
