#!/usr/bin/env node
// One-command setup for the desktop application from a checkout. Run through setup.bat, which fetches the pinned
// build tools first (including Node.js) and then starts this script.
//
//   setup.bat                 interactive setup (step-by-step screens with Back and a review screen)
//   setup.bat --plain         the same questions as plain prompts, for terminals without screen control
//   setup.bat --yes [flags]   no questions: flags, then the values saved last time, then defaults
//
// Flags: --build app|installer --start yes|no --hosting skip|setup
//
// Answers are saved in setup.local.json (ignored by Git) so a re-run keeps them. The script runs build.bat /s, then
// build-installer.bat /s when asked, then the file hosting setup when asked, starts the built application, checks
// that it is still running after a few seconds and prints the path and process id that answered. Nothing here is a
// secret; the file hosting setup keeps its own secrets in its own owner-only files.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SAVED_FILE = 'setup.local.json';
export const APP_EXE = path.join('out', 'material-file-encryptor-win32-x64', 'MaterialFileEncryptor.exe');
export const DEFAULTS = Object.freeze({ build: 'app', start: 'yes', hosting: 'skip' });
export const STEPS = Object.freeze([
  { field: 'build', title: 'What to build', help: 'The application alone is enough to use it on this PC. The installer also makes Setup.exe and the update packages.',
    choices: [['app', 'The application'], ['installer', 'The application and its installer']] },
  { field: 'hosting', title: 'File hosting server', help: 'The server that serves download links for shared files. The application can also set it up later.',
    choices: [['skip', 'Not now'], ['setup', 'Set it up now (needs Docker)']] },
  { field: 'start', title: 'Start the application', help: 'Start the built application and check that it is running.',
    choices: [['yes', 'Start it when the build finishes'], ['no', 'Only build it']] },
]);
const label = (step, value) => step.choices.find(([id]) => id === value)?.[1] ?? String(value ?? '');

export function checkField(field, value) {
  const step = STEPS.find(item => item.field === field);
  if (!step) return 'Unknown setting.';
  return step.choices.some(([id]) => id === value) ? null : `Choose one of: ${step.choices.map(([id]) => id).join(', ')}.`;
}
export function validate(values) {
  const problems = {};
  for (const step of STEPS) { const message = checkField(step.field, values[step.field]); if (message) problems[step.field] = message; }
  return problems;
}

/** Values saved by an earlier run. A missing or unreadable file gives none; unknown or invalid entries are ignored. */
export function readSaved(dir, read = file => (existsSync(file) ? readFileSync(file, 'utf8') : null)) {
  let data = null;
  try { data = JSON.parse(read(path.join(dir, SAVED_FILE)) ?? 'null'); } catch { data = null; }
  const values = {};
  if (data && typeof data === 'object') for (const step of STEPS) if (!checkField(step.field, data[step.field])) values[step.field] = data[step.field];
  return values;
}

/**
 * Runs the questions through `ask({step, index, count, current, error, review})`, which returns the typed text.
 * An empty answer keeps the shown value, "b" goes back one step, and the review screen accepts Enter to confirm,
 * a step number to change it, "b" to go back or "q" to quit. Returns the final values, or null when the person quits.
 */
export async function runSteps(initial, ask) {
  const values = { ...initial };
  let index = 0, error = null, editing = false;
  for (;;) {
    if (index >= STEPS.length) {
      const answer = String(await ask({ review: STEPS.map((step, i) => ({ number: i + 1, title: step.title, value: label(step, values[step.field]) })), error }) ?? '').trim().toLowerCase();
      error = null;
      if (answer === '') return values;
      if (answer === 'q') return null;
      if (answer === 'b') { index = STEPS.length - 1; editing = false; continue; }
      const number = Number(answer);
      if (Number.isInteger(number) && number >= 1 && number <= STEPS.length) { index = number - 1; editing = true; continue; }
      error = 'Press Enter to confirm, type a step number to change it, b to go back or q to quit.';
      continue;
    }
    const step = STEPS[index];
    const answer = String(await ask({ step, index, count: STEPS.length, current: label(step, values[step.field]), error }) ?? '').trim();
    error = null;
    if (answer.toLowerCase() === 'q') return null;
    if (answer.toLowerCase() === 'b') { index = Math.max(0, index - 1); editing = false; continue; }
    const value = answer === '' ? values[step.field] : (step.choices[Number(answer) - 1]?.[0] ?? answer.toLowerCase());
    const message = checkField(step.field, value);
    if (message) { error = message; continue; }
    values[step.field] = value;
    index = editing ? STEPS.length : index + 1;
    if (index >= STEPS.length) editing = false;
  }
}

export function parseFlags(argv) {
  const flags = { plain: false, yes: false, help: false, values: {} };
  const map = { '--build': 'build', '--start': 'start', '--hosting': 'hosting' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--plain') flags.plain = true;
    else if (arg === '--yes' || arg === '-y') flags.yes = true;
    else if (arg === '--help' || arg === '-h') flags.help = true;
    else if (map[arg] && i + 1 < argv.length) {
      const value = String(argv[++i]).toLowerCase(), message = checkField(map[arg], value);
      if (message) throw new Error(`${arg}: ${message}`);
      flags.values[map[arg]] = value;
    } else throw new Error(`Unknown or incomplete option: ${arg}`);
  }
  return flags;
}

/** The commands a confirmed set of values runs, in order. Each is [title, file, args, options]. */
export function plan(values, { root = ROOT, plain = false } = {}) {
  const steps = [['Building the application', 'cmd.exe', ['/d', '/c', 'build.bat', '/s'], { cwd: root }]];
  if (values.build === 'installer') steps.push(['Building the installer', 'cmd.exe', ['/d', '/c', 'build-installer.bat', '/s'], { cwd: root }]);
  if (values.hosting === 'setup') steps.push(['Setting up the file hosting server', process.execPath, ['setup.mjs', ...(plain ? ['--plain'] : [])], { cwd: path.join(root, 'file-hosting'), interactive: true }]);
  return steps;
}

function terminalAsker({ plain }) {
  const input = process.stdin, output = process.stdout, screen = !plain && output.isTTY;
  const rl = readline.createInterface({ input, output, terminal: input.isTTY });
  const queue = [], waiting = [];
  let ended = false;
  rl.on('line', text => { const next = waiting.shift(); if (next) next(text); else queue.push(text); });
  rl.on('close', () => { ended = true; while (waiting.length) waiting.shift()('q'); });
  const question = prompt => new Promise(resolve => { output.write(prompt); if (queue.length) resolve(queue.shift()); else if (ended) resolve('q'); else waiting.push(resolve); });
  const ask = ({ step, index, count, current, error, review }) => {
    if (screen) output.write('\x1b[2J\x1b[H');
    output.write('Material File Encryptor setup\n\n');
    if (review) {
      output.write('Review\n\n');
      for (const row of review) output.write(`  ${row.number}. ${row.title}: ${row.value}\n`);
      if (error) output.write(`\n! ${error}\n`);
      return question('\nEnter to confirm and build, a number to change, b back, q quit: ');
    }
    output.write(`Step ${index + 1} of ${count}: ${step.title}\n${step.help}\n`);
    step.choices.forEach(([, text], i) => output.write(`  ${i + 1}. ${text}\n`));
    if (error) output.write(`\n! ${error}\n`);
    return question(`\n${step.title} [${current}] (number, Enter to keep, b back, q quit): `);
  };
  return { ask, close: () => rl.close() };
}

function save(root, values) {
  const file = path.join(root, SAVED_FILE), part = file + '.part';
  writeFileSync(part, JSON.stringify(values, null, 2) + '\n');
  renameSync(part, file);
}

/** Starts the built application detached and reports whether it is still running after `seconds`. */
export async function startAndVerify({ root = ROOT, seconds = 8, launch = spawn, alive = isRunning, wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const exe = path.join(root, APP_EXE);
  if (!existsSync(exe)) return { ok: false, error: `The built application is missing: ${exe}` };
  const child = launch(exe, [], { cwd: root, detached: true, stdio: 'ignore' });
  child.unref?.();
  if (!child.pid) return { ok: false, error: 'The application did not start.' };
  await wait(seconds * 1000);
  return alive(child.pid) ? { ok: true, exe, pid: child.pid } : { ok: false, error: `The application started (process ${child.pid}) but was no longer running after ${seconds} seconds.` };
}
function isRunning(pid) {
  const out = spawnSync('tasklist.exe', ['/FI', `PID eq ${pid}`, '/NH', '/FO', 'CSV'], { encoding: 'utf8' });
  return out.status === 0 && out.stdout.includes(`"${pid}"`);
}

export async function main(argv = process.argv.slice(2), { root = ROOT, run = spawnSync, out = process.stdout, asker = terminalAsker, start = startAndVerify } = {}) {
  let flags;
  try { flags = parseFlags(argv); } catch (error) { out.write(`${error.message}\n`); return 2; }
  if (flags.help) { out.write(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).map(line => line.replace(/^\/\/ ?/, '')).join('\n') + '\n'); return 0; }
  const initial = { ...DEFAULTS, ...readSaved(root), ...flags.values };
  let values = initial;
  if (!flags.yes) {
    const terminal = asker({ plain: flags.plain });
    try { values = await runSteps(initial, terminal.ask); } finally { terminal.close(); }
    if (!values) { out.write('Setup stopped. Nothing was changed.\n'); return 1; }
  }
  const problems = validate(values);
  if (Object.keys(problems).length) { out.write(`${Object.values(problems)[0]}\n`); return 2; }
  save(root, values);
  for (const [title, file, args, options] of plan(values, { root, plain: flags.plain })) {
    out.write(`\n${title}...\n`);
    const result = run(file, args, { cwd: options.cwd, stdio: 'inherit', windowsHide: !options.interactive });
    if (result.error || result.status !== 0) { out.write(`${title} failed${result.status != null ? ` (exit code ${result.status})` : ''}. Fix the problem shown above and run setup again; your answers are kept.\n`); return result.status || 1; }
  }
  if (values.start === 'no') { out.write(`\nBuilt: ${path.join(root, APP_EXE)}\n`); return 0; }
  out.write('\nStarting the application...\n');
  const started = await start({ root, values });
  if (!started.ok) { out.write(`${started.error}\n`); return 1; }
  out.write(`\nRunning: ${started.exe} (process ${started.pid})\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = await main();
