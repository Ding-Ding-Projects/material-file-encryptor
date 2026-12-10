import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULTS, STEPS, APP_EXE, SAVED_FILE, runSteps, parseFlags, readSaved, plan, main, startAndVerify } from '../scripts/setup.mjs';

const scripted = answers => { const seen = []; return { seen, ask: async screen => { seen.push(screen); return answers.shift() ?? 'q'; } }; };
const sink = () => { const lines = []; return { lines, write: text => lines.push(text), get text() { return lines.join(''); } }; };
const temp = () => mkdtempSync(path.join(os.tmpdir(), 'mfe-setup-'));

test('desktop setup: every step offers numbered choices, keeps a value on Enter, goes back and changes from the review', async () => {
  const { ask, seen } = scripted(['2', 'b', '', '2', '', '3', '2', '']);
  const values = await runSteps({ ...DEFAULTS }, ask);
  assert.deepEqual(values, { build: 'installer', hosting: 'setup', start: 'no' });
  assert.equal(seen[0].count, STEPS.length);
  assert.equal(seen[1].step.field, 'hosting');
  assert.equal(seen[2].step.field, 'build', 'b went back one step');
  assert.ok(seen.some(screen => screen.review));
});

test('desktop setup: invalid answers are refused with a message and q quits without values', async () => {
  const { ask, seen } = scripted(['9', 'q']);
  assert.equal(await runSteps({ ...DEFAULTS }, ask), null);
  assert.match(seen[1].error, /Choose one of/);
});

test('desktop setup: flags are checked, saved answers are kept and invalid saved entries are ignored', () => {
  assert.deepEqual(parseFlags(['--yes', '--build', 'installer', '--start', 'no']), { plain: false, yes: true, help: false, values: { build: 'installer', start: 'no' } });
  assert.throws(() => parseFlags(['--build', 'everything']), /Choose one of/);
  assert.throws(() => parseFlags(['--token', 'x']), /Unknown/);
  const dir = temp();
  writeFileSync(path.join(dir, SAVED_FILE), JSON.stringify({ build: 'installer', hosting: 'nonsense', extra: 1 }));
  assert.deepEqual(readSaved(dir), { build: 'installer' });
  writeFileSync(path.join(dir, SAVED_FILE), '{ broken');
  assert.deepEqual(readSaved(dir), {});
});

test('desktop setup: the plan runs the real build entry points in order and the hosting setup only when asked', () => {
  const titles = values => plan(values, { root: 'C:/repo' }).map(([, , args]) => args.join(' '));
  assert.deepEqual(titles({ build: 'app', hosting: 'skip' }), ['/d /c build.bat /s']);
  assert.deepEqual(titles({ build: 'installer', hosting: 'setup' }), ['/d /c build.bat /s', '/d /c build-installer.bat /s', 'setup.mjs']);
  assert.equal(plan({ build: 'app', hosting: 'setup' }, { root: 'C:/repo', plain: true })[1][2].at(-1), '--plain');
});

test('desktop setup: a non-interactive run saves answers, builds, starts and prints the running application', async () => {
  const root = temp(), out = sink(), runs = [];
  const run = (file, args) => { runs.push(args.join(' ')); return { status: 0 }; };
  const code = await main(['--yes', '--build', 'installer'], { root, run, out, start: async () => ({ ok: true, exe: path.join(root, APP_EXE), pid: 4242 }) });
  assert.equal(code, 0);
  assert.deepEqual(runs, ['/d /c build.bat /s', '/d /c build-installer.bat /s']);
  assert.match(out.text, /Running: .*MaterialFileEncryptor\.exe \(process 4242\)/);
  assert.deepEqual(JSON.parse(readFileSync(path.join(root, SAVED_FILE), 'utf8')), { build: 'installer', start: 'yes', hosting: 'skip' });
  // A re-run with no flags keeps the saved answers.
  const again = [];
  await main(['--yes'], { root, run: (file, args) => { again.push(args.join(' ')); return { status: 0 }; }, out: sink(), start: async () => ({ ok: true, exe: 'x', pid: 1 }) });
  assert.deepEqual(again, ['/d /c build.bat /s', '/d /c build-installer.bat /s']);
});

test('desktop setup: a failed build stops with its exit code and keeps the answers; quitting changes nothing', async () => {
  const root = temp(), out = sink();
  const code = await main(['--yes'], { root, run: () => ({ status: 7 }), out, start: async () => { throw new Error('must not start'); } });
  assert.equal(code, 7);
  assert.match(out.text, /Building the application failed \(exit code 7\)/);
  assert.ok(existsSync(path.join(root, SAVED_FILE)));
  const root2 = temp(), out2 = sink();
  const quit = await main([], { root: root2, run: () => { throw new Error('must not build'); }, out: out2, asker: () => ({ ask: async () => 'q', close() {} }) });
  assert.equal(quit, 1);
  assert.equal(existsSync(path.join(root2, SAVED_FILE)), false);
});

test('desktop setup: starting reports a missing build, an exit after start, and a running process', async () => {
  const root = temp();
  assert.match((await startAndVerify({ root })).error, /missing/);
  mkdirSync(path.dirname(path.join(root, APP_EXE)), { recursive: true });
  writeFileSync(path.join(root, APP_EXE), '');
  const launch = () => ({ pid: 99, unref() {} });
  const wait = async () => {};
  assert.match((await startAndVerify({ root, launch, wait, alive: () => false })).error, /no longer running/);
  assert.deepEqual(await startAndVerify({ root, launch, wait, alive: () => true }), { ok: true, exe: path.join(root, APP_EXE), pid: 99 });
});
