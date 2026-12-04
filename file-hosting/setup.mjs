#!/usr/bin/env node
// One-command setup for the file hosting server.
//
//   node setup.mjs                 interactive setup (step-by-step screens with Back and a review screen)
//   node setup.mjs --plain         the same questions as plain prompts, for terminals without screen control
//   node setup.mjs --yes [flags]   no questions: flags, then existing values, then defaults
//
// Flags: --dir <folder> --name <instance> --port <1024-65535> --cache-gb <1-2000> --tunnel none|quick|named
//        --public-url <https://...> --image <image> --tunnel-token-file <file> --no-start --print-admin-token
//
// It writes .env, hosting.env and (for your own Cloudflare tunnel) tunnel.env next to compose.yaml, generates the
// administrator token, keeps every existing value on a re-run, then starts the containers with docker compose,
// waits until the server answers its health check and prints the address that answered. Secrets are written
// owner-only and never printed, except the administrator token when --print-admin-token is given. The tunnel token is
// read from a file or typed with the input hidden, never taken as a command-line value, so it stays out of shell
// history. Requires Node.js 20 or later and Docker with the compose plugin.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, renameSync, chmodSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const DEFAULTS = Object.freeze({ name: 'file-hosting', port: 8790, cacheGb: 10, tunnel: 'none', publicUrl: '', image: 'ghcr.io/ding-ding-projects/material-file-encryptor-hosting:latest' });
export const TUNNELS = Object.freeze(['none', 'quick', 'named']);
const TUNNEL_LABELS = { none: 'Local network only', quick: 'Temporary public address (trycloudflare.com)', named: 'Your own Cloudflare tunnel' };
const NAME = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
const IMAGE = /^[a-z0-9][a-z0-9._/-]{0,200}(?::[A-Za-z0-9._-]{1,128})?(?:@sha256:[a-f0-9]{64})?$/;
const TOKEN = /^[A-Za-z0-9_=+/.-]{20,4096}$/;
const ADMIN = /^[A-Za-z0-9_=+/.-]{32,4096}$/;

/** Reads KEY=value lines. Comments and blank lines are ignored; nothing is expanded or executed. */
export function parseEnv(text) {
  const values = {};
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const match = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (match && !line.trim().startsWith('#')) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

/** Existing values in the folder, so a re-run keeps them. Missing files are simply absent. */
export function readExisting(dir, read = file => (existsSync(file) ? readFileSync(file, 'utf8') : null)) {
  const env = parseEnv(read(path.join(dir, '.env')));
  const hosting = parseEnv(read(path.join(dir, 'hosting.env')));
  const tunnel = parseEnv(read(path.join(dir, 'tunnel.env')));
  const values = {};
  if (env.INSTANCE) values.name = env.INSTANCE;
  if (env.PORT) values.port = Number(env.PORT);
  if (env.CACHE_MAX_GB) values.cacheGb = Number(env.CACHE_MAX_GB);
  if (env.FILE_HOSTING_IMAGE) values.image = env.FILE_HOSTING_IMAGE;
  if (env.FILE_HOSTING_TUNNEL) values.tunnel = env.FILE_HOSTING_TUNNEL;
  if (env.FILE_HOSTING_PUBLIC_URL) values.publicUrl = env.FILE_HOSTING_PUBLIC_URL;
  // A folder written by the desktop application records no tunnel choice; an existing tunnel.env means its own tunnel.
  if (!values.tunnel && tunnel.TUNNEL_TOKEN) values.tunnel = 'named';
  return { values, adminToken: hosting.ADMIN_TOKEN || null, tunnelToken: tunnel.TUNNEL_TOKEN || null };
}

/** Validation of one field. Returns an error message, or null when the value is fine. Never echoes a secret. */
export function checkField(field, value, values = {}) {
  switch (field) {
    case 'name': return NAME.test(String(value)) ? null : 'Use 3 to 32 lowercase letters, digits and hyphens.';
    case 'port': { const n = Number(value); return Number.isSafeInteger(n) && n >= 1024 && n <= 65535 ? null : 'Choose a port between 1024 and 65535.'; }
    case 'cacheGb': { const n = Number(value); return Number.isFinite(n) && n >= 1 && n <= 2000 ? null : 'Choose a cache size between 1 and 2000 GB.'; }
    case 'tunnel': return TUNNELS.includes(value) ? null : 'Choose 1, 2 or 3.';
    case 'publicUrl': {
      if (values.tunnel !== 'named') return null;
      let url; try { url = new URL(String(value)); } catch { return 'Type the public address, for example https://files.example.com'; }
      return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.hostname.includes('.') ? null : 'The public address must be a plain https:// address.';
    }
    case 'tunnelToken': return values.tunnel !== 'named' || TOKEN.test(String(value ?? '').trim()) ? null : 'The tunnel token does not look right. Copy it again from the Cloudflare dashboard.';
    case 'image': return IMAGE.test(String(value)) ? null : 'The image name is not valid.';
    default: return 'Unknown setting.';
  }
}

/** Every value checked together. Returns {field: message} for each problem. */
export function validate(values) {
  const problems = {};
  for (const field of ['name', 'port', 'cacheGb', 'tunnel', 'publicUrl', 'tunnelToken', 'image']) { const message = checkField(field, values[field], values); if (message) problems[field] = message; }
  return problems;
}

export const generateAdminToken = (random = randomBytes) => random(32).toString('base64url');

const line = (key, value) => { const text = String(value); if (/[\r\n]/.test(text)) throw new Error(`${key} contains a line break.`); return `${key}=${text}\n`; };

/** The files to write. hosting.env and tunnel.env hold secrets. */
export function buildFiles(values, { adminToken, tunnelToken }) {
  if (!ADMIN.test(adminToken || '')) throw new Error('The administrator token is missing or too short.');
  const files = {
    '.env': line('INSTANCE', values.name) + line('PORT', values.port) + line('CACHE_MAX_GB', values.cacheGb) + line('FILE_HOSTING_IMAGE', values.image) + line('FILE_HOSTING_TUNNEL', values.tunnel) + (values.tunnel === 'named' ? line('FILE_HOSTING_PUBLIC_URL', values.publicUrl) : ''),
    'hosting.env': line('ADMIN_TOKEN', adminToken),
  };
  if (values.tunnel === 'named') files['tunnel.env'] = line('TUNNEL_TOKEN', String(tunnelToken).trim());
  return files;
}
export const SECRET_FILES = new Set(['hosting.env', 'tunnel.env']);

export function composeArgs(tunnel) {
  return ['compose', ...(tunnel === 'quick' ? ['--profile', 'quick-tunnel'] : tunnel === 'named' ? ['--profile', 'named-tunnel'] : []), 'up', '-d', '--remove-orphans'];
}

export function quickTunnelUrl(logText) {
  const matches = String(logText).match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com/g);
  return matches ? matches.at(-1) : null;
}

/** The questions, in order. `when` hides a step that does not apply; `secret` hides typed input. */
export const STEPS = Object.freeze([
  { field: 'name', title: 'Instance name', help: 'Names the containers and the data volume. Lowercase letters, digits and hyphens.' },
  { field: 'port', title: 'Port', help: 'The port on this computer that serves download links.' },
  { field: 'cacheGb', title: 'Cache size (GB)', help: 'How much encrypted data the server may keep on disk before it removes the oldest.' },
  { field: 'tunnel', title: 'How people reach it', help: 'Choose a number.', choices: TUNNELS },
  { field: 'publicUrl', title: 'Public address', help: 'The https:// address your Cloudflare tunnel serves.', when: values => values.tunnel === 'named' },
  { field: 'tunnelToken', title: 'Tunnel token', help: 'From the Cloudflare dashboard. Your typing is hidden.', when: values => values.tunnel === 'named', secret: true },
  { field: 'image', title: 'Server image', help: 'Keep the default unless you build your own image.' },
]);

const display = (step, values) => step.secret ? (values[step.field] ? 'saved (hidden)' : 'not set') : step.choices ? TUNNEL_LABELS[values[step.field]] : String(values[step.field] ?? '');

/**
 * Runs the questions through `ask({step, index, count, current, error, review})`, which returns the typed text.
 * "b" goes back one step, an empty answer keeps the shown value, and the review screen accepts Enter to confirm,
 * a step number to change it, "b" to go back or "q" to quit. Returns the final values, or null when the person quits.
 */
export async function runSteps(initial, ask) {
  const values = { ...initial };
  const visible = () => STEPS.filter(step => !step.when || step.when(values));
  let index = 0, error = null, editing = false;
  for (;;) {
    const steps = visible();
    if (index >= steps.length) {
      const answer = String(await ask({ review: steps.map((step, i) => ({ number: i + 1, title: step.title, value: display(step, values) })), error }) ?? '').trim().toLowerCase();
      error = null;
      if (answer === '') { const problems = validate(values); const first = Object.keys(problems)[0]; if (!first) return values; index = steps.findIndex(step => step.field === first); error = problems[first]; if (index < 0) index = 0; continue; }
      if (answer === 'q') return null;
      if (answer === 'b') { index = steps.length - 1; editing = false; continue; }
      const number = Number(answer);
      if (Number.isInteger(number) && number >= 1 && number <= steps.length) { index = number - 1; editing = true; continue; }
      error = 'Press Enter to confirm, type a step number to change it, b to go back or q to quit.';
      continue;
    }
    const step = steps[index];
    const raw = String(await ask({ step, index, count: steps.length, current: display(step, values), error }) ?? '');
    error = null;
    const answer = raw.trim();
    if (!step.secret && answer.toLowerCase() === 'b') { index = Math.max(0, index - 1); editing = false; continue; }
    if (step.secret && answer === '' && values[step.field]) { index = editing ? visible().length : index + 1; continue; }
    let value = answer === '' ? values[step.field] : answer;
    if (step.choices && answer !== '') value = step.choices[Number(answer) - 1] ?? answer;
    if (step.field === 'port' || step.field === 'cacheGb') value = Number(value);
    if (step.field === 'name') value = String(value ?? '').toLowerCase();
    const message = checkField(step.field, value, { ...values, [step.field]: value });
    if (message) { error = message; continue; }
    values[step.field] = value;
    // A change made from the review returns to the review, unless it revealed a step that still needs an answer.
    const after = visible();
    index = editing ? after.findIndex((item, i) => i > index && item.field !== undefined && !(item.field in values && values[item.field] !== '' && values[item.field] !== null && values[item.field] !== undefined)) : index + 1;
    if (editing && index < 0) index = after.length;
    if (index >= after.length) editing = false;
  }
}

function writeOwnerOnly(file, text, secret) {
  const temporary = file + '.part';
  writeFileSync(temporary, text, { mode: secret ? 0o600 : 0o644 });
  if (secret) { try { chmodSync(temporary, 0o600); } catch { /* not supported on this file system */ } }
  renameSync(temporary, file);
}

function parseFlags(argv) {
  const flags = { plain: false, yes: false, start: true, printAdmin: false };
  const map = { '--dir': 'dir', '--name': 'name', '--port': 'port', '--cache-gb': 'cacheGb', '--tunnel': 'tunnel', '--public-url': 'publicUrl', '--image': 'image', '--tunnel-token-file': 'tunnelTokenFile' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--plain') flags.plain = true;
    else if (arg === '--yes' || arg === '-y') flags.yes = true;
    else if (arg === '--no-start') flags.start = false;
    else if (arg === '--print-admin-token') flags.printAdmin = true;
    else if (arg === '--help' || arg === '-h') flags.help = true;
    else if (map[arg] && i + 1 < argv.length) flags[map[arg]] = argv[++i];
    else throw new Error(`Unknown or incomplete option: ${arg}`);
  }
  return flags;
}

/** A terminal asker: full screens when the terminal allows it, plain prompts otherwise. */
function terminalAsker({ plain }) {
  const input = process.stdin, output = process.stdout;
  const screen = !plain && output.isTTY;
  let muted = false;
  const rl = readline.createInterface({ input, output, terminal: input.isTTY });
  const original = rl._writeToOutput?.bind(rl);
  if (original) rl._writeToOutput = text => { if (!muted || /[\r\n]/.test(text)) original(text); };
  // Lines are queued so piped answers that arrive all at once are never dropped between questions.
  const queue = [], waiting = [];
  let ended = false;
  rl.on('line', text => { const next = waiting.shift(); if (next) next(text); else queue.push(text); });
  rl.on('close', () => { ended = true; while (waiting.length) waiting.shift()('q'); });
  const question = (prompt, secret) => new Promise(resolve => {
    output.write(prompt);
    muted = secret && input.isTTY;
    const finish = answer => { muted = false; if (secret && input.isTTY) output.write('\n'); resolve(answer); };
    if (queue.length) finish(queue.shift()); else if (ended) finish('q'); else waiting.push(finish);
  });
  const ask = async ({ step, index, count, current, error, review }) => {
    if (screen) output.write('\x1b[2J\x1b[H');
    output.write('File hosting setup\n\n');
    if (review) {
      output.write('Review\n\n');
      for (const row of review) output.write(`  ${row.number}. ${row.title}: ${row.value}\n`);
      output.write('\nAn administrator token is generated (or kept) and saved in hosting.env.\n');
      if (error) output.write(`\n! ${error}\n`);
      return question('\nEnter to confirm and start, a number to change, b back, q quit: ', false);
    }
    output.write(`Step ${index + 1} of ${count}: ${step.title}\n${step.help}\n`);
    if (step.choices) step.choices.forEach((choice, i) => output.write(`  ${i + 1}. ${TUNNEL_LABELS[choice]}\n`));
    if (error) output.write(`\n! ${error}\n`);
    return question(`\n${step.title} [${current}]${step.secret ? '' : ' (b to go back)'}: `, !!step.secret);
  };
  return { ask, close: () => rl.close() };
}

function waitFor(check, seconds) {
  const until = Date.now() + seconds * 1000;
  for (;;) { const value = check(); if (value) return value; if (Date.now() > until) return null; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000); }
}

function healthy(port) {
  const result = spawnSync(process.execPath, ['-e', `fetch('http://127.0.0.1:${port}/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))`], { timeout: 5000 });
  return result.status === 0;
}

function lanAddress() {
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (/vethernet|wsl|docker|virtualbox|vmware|loopback/i.test(name)) continue;
    for (const item of list || []) if ((item.family === 'IPv4' || item.family === 4) && !item.internal && !/^169\.254\./.test(item.address)) return item.address;
  }
  return '127.0.0.1';
}

export async function main(argv = process.argv.slice(2)) {
  const flags = parseFlags(argv);
  if (flags.help) { process.stdout.write(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 16).map(text => text.replace(/^\/\/ ?/, '')).join('\n') + '\n'); return 0; }
  const dir = path.resolve(flags.dir || path.dirname(fileURLToPath(import.meta.url)));
  if (!existsSync(path.join(dir, 'compose.yaml'))) throw new Error(`compose.yaml was not found in ${dir}.`);
  const existing = readExisting(dir);
  const fromFlags = {};
  for (const key of ['name', 'port', 'cacheGb', 'tunnel', 'publicUrl', 'image']) if (flags[key] !== undefined) fromFlags[key] = ['port', 'cacheGb'].includes(key) ? Number(flags[key]) : flags[key];
  let tunnelToken = existing.tunnelToken;
  if (flags.tunnelTokenFile) tunnelToken = readFileSync(path.resolve(flags.tunnelTokenFile), 'utf8').trim();
  else if (process.env.FILE_HOSTING_TUNNEL_TOKEN) tunnelToken = process.env.FILE_HOSTING_TUNNEL_TOKEN.trim();
  let values = { ...DEFAULTS, ...existing.values, ...fromFlags, tunnelToken };
  if (!flags.yes) {
    if (!process.stdin.isTTY && !flags.plain) throw new Error('No terminal is attached. Use --plain to answer from piped input, or --yes with flags.');
    const asker = terminalAsker({ plain: flags.plain });
    try { values = await runSteps(values, asker.ask); } finally { asker.close(); }
    if (!values) { process.stdout.write('Setup cancelled. Nothing was changed.\n'); return 1; }
  }
  const problems = validate(values);
  if (Object.keys(problems).length) throw new Error(Object.entries(problems).map(([field, message]) => `${field}: ${message}`).join('\n'));
  const adminToken = existing.adminToken && ADMIN.test(existing.adminToken) ? existing.adminToken : generateAdminToken();
  const files = buildFiles(values, { adminToken, tunnelToken: values.tunnelToken });
  for (const [name, text] of Object.entries(files)) writeOwnerOnly(path.join(dir, name), text, SECRET_FILES.has(name));
  process.stdout.write(`Saved ${Object.keys(files).join(', ')} in ${dir}. ${existing.adminToken ? 'The existing administrator token was kept.' : 'A new administrator token was generated.'}\n`);
  if (flags.printAdmin) process.stdout.write(`Administrator token: ${adminToken}\n`);
  if (!flags.start) { process.stdout.write(`Start it later with: docker ${composeArgs(values.tunnel).join(' ')}\n`); return 0; }
  const up = spawnSync('docker', composeArgs(values.tunnel), { cwd: dir, stdio: 'inherit' });
  if (up.status !== 0) throw new Error('docker compose could not start the server. Check that Docker is running, then run this command again; your answers are kept.');
  if (!waitFor(() => healthy(values.port), 90)) throw new Error(`The server did not answer its health check on port ${values.port} within 90 seconds. See: docker compose logs file-hosting`);
  const local = `http://${lanAddress()}:${values.port}`;
  process.stdout.write(`\nReady. The server answered its health check.\n  On your network: ${local}\n`);
  if (values.tunnel === 'named') process.stdout.write(`  Public address: ${values.publicUrl} (served by your Cloudflare tunnel)\n`);
  if (values.tunnel === 'quick') {
    const url = waitFor(() => quickTunnelUrl(spawnSync('docker', ['compose', '--profile', 'quick-tunnel', 'logs', '--no-color', '--tail', '400', 'quick-tunnel'], { cwd: dir, encoding: 'utf8' }).stdout), 60);
    process.stdout.write(url ? `  Temporary public address: ${url}\n` : '  The temporary public address has not appeared yet. See: docker compose logs quick-tunnel\n');
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then(code => { process.exitCode = code; }, error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
