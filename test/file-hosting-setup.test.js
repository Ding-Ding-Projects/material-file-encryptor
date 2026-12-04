import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, copyFileSync, statSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseEnv, readExisting, checkField, validate, buildFiles, runSteps, composeArgs, quickTunnelUrl, generateAdminToken, DEFAULTS, STEPS } from '../file-hosting/setup.mjs';

const script = new URL('../file-hosting/setup.mjs', import.meta.url);
const compose = new URL('../file-hosting/compose.yaml', import.meta.url);
const scripted = answers => { const seen = []; return { seen, ask: async prompt => { seen.push(prompt); return answers.shift() ?? ''; } }; };

test('env files are read literally and existing values are kept for a re-run', () => {
  assert.deepEqual(parseEnv('# note\nPORT=9000\nNAME="a b"\n\nBAD LINE\n'), { PORT: '9000', NAME: 'a b' });
  const files = { '/x/.env': 'INSTANCE=mfe-home\nPORT=9100\nCACHE_MAX_GB=20\nFILE_HOSTING_IMAGE=example/image:1\n', '/x/hosting.env': 'ADMIN_TOKEN=' + 'a'.repeat(43) + '\n', '/x/tunnel.env': 'TUNNEL_TOKEN=' + 't'.repeat(30) + '\n' };
  const existing = readExisting('/x', file => files[file] ?? null);
  assert.deepEqual(existing.values, { name: 'mfe-home', port: 9100, cacheGb: 20, image: 'example/image:1', tunnel: 'named' });
  assert.equal(existing.adminToken, 'a'.repeat(43));
  assert.equal(existing.tunnelToken, 't'.repeat(30));
  assert.deepEqual(readExisting('/none', () => null), { values: {}, adminToken: null, tunnelToken: null });
});

test('every field is validated and secrets are never echoed in a message', () => {
  assert.equal(checkField('name', 'Ab'), 'Use 3 to 32 lowercase letters, digits and hyphens.');
  assert.equal(checkField('port', 80), 'Choose a port between 1024 and 65535.');
  assert.equal(checkField('cacheGb', 0), 'Choose a cache size between 1 and 2000 GB.');
  assert.equal(checkField('publicUrl', 'http://x.example', { tunnel: 'named' }), 'The public address must be a plain https:// address.');
  assert.equal(checkField('publicUrl', 'anything', { tunnel: 'none' }), null);
  const secret = 'short secret';
  const message = checkField('tunnelToken', secret, { tunnel: 'named' });
  assert.ok(message && !message.includes(secret));
  assert.deepEqual(validate({ ...DEFAULTS }), {});
});

test('the generated administrator token is long and the files keep secrets apart', () => {
  const token = generateAdminToken();
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const files = buildFiles({ ...DEFAULTS, tunnel: 'named', publicUrl: 'https://files.example.com' }, { adminToken: token, tunnelToken: 't'.repeat(30) });
  assert.deepEqual(Object.keys(files).sort(), ['.env', 'hosting.env', 'tunnel.env']);
  assert.ok(!files['.env'].includes(token) && !files['.env'].includes('t'.repeat(30)));
  assert.equal(files['hosting.env'], `ADMIN_TOKEN=${token}\n`);
  assert.throws(() => buildFiles(DEFAULTS, { adminToken: 'short' }), /administrator token/);
  assert.throws(() => buildFiles({ ...DEFAULTS, name: 'a\nb' }, { adminToken: token }), /line break/);
  assert.deepEqual(composeArgs('quick'), ['compose', '--profile', 'quick-tunnel', 'up', '-d', '--remove-orphans']);
  assert.equal(quickTunnelUrl('x https://old-one.trycloudflare.com y https://new-two.trycloudflare.com'), 'https://new-two.trycloudflare.com');
});

test('steps support defaults, Back, validation and the review screen', async () => {
  // Enter keeps the name, a bad port is refused, b goes back to the name, then answers continue to the review.
  const { ask, seen } = scripted(['', '80', 'b', 'my-files', '9200', '', '2', '', '']);
  const values = await runSteps({ ...DEFAULTS }, ask);
  assert.deepEqual({ name: values.name, port: values.port, tunnel: values.tunnel }, { name: 'my-files', port: 9200, tunnel: 'quick' });
  assert.equal(seen[2].error, 'Choose a port between 1024 and 65535.');
  assert.equal(seen[3].step.field, 'name');
  const review = seen.at(-1).review;
  assert.ok(review.some(row => row.title === 'How people reach it' && /Temporary/.test(row.value)));
  assert.ok(!review.some(row => row.title === 'Tunnel token'));
});

test('the review screen can change a step or quit, and a hidden secret is shown only as saved', async () => {
  const quit = await runSteps({ ...DEFAULTS }, scripted(['', '', '', '', '', 'q']).ask);
  assert.equal(quit, null);
  const named = scripted(['', '', '', '3', 'https://files.example.com', 'x'.repeat(30), '', '3', '2', '']);
  const values = await runSteps({ ...DEFAULTS }, named.ask);
  assert.equal(values.tunnel, 'named');
  assert.equal(values.cacheGb, 2);
  const review = named.seen.find(prompt => prompt.review).review;
  assert.equal(review.find(row => row.title === 'Tunnel token').value, 'saved (hidden)');
  assert.ok(!JSON.stringify(named.seen).includes('x'.repeat(30)));
  assert.equal(STEPS.find(step => step.field === 'tunnelToken').secret, true);
});

test('the command writes owner-only secrets, keeps values on a re-run and never prints a token', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hosting-setup-'));
  try {
    copyFileSync(compose, join(dir, 'compose.yaml'));
    const run = args => spawnSync(process.execPath, [script.pathname, '--dir', dir, '--no-start', ...args], { encoding: 'utf8' });
    const first = run(['--yes', '--name', 'home-files', '--port', '9300']);
    assert.equal(first.status, 0, first.stderr);
    const token = parseEnv(readFileSync(join(dir, 'hosting.env'), 'utf8')).ADMIN_TOKEN;
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.ok(!first.stdout.includes(token));
    if (process.platform !== 'win32') assert.equal(statSync(join(dir, 'hosting.env')).mode & 0o777, 0o600);
    const second = run(['--yes', '--cache-gb', '30']);
    assert.equal(second.status, 0, second.stderr);
    const env = parseEnv(readFileSync(join(dir, '.env'), 'utf8'));
    assert.deepEqual([env.INSTANCE, env.PORT, env.CACHE_MAX_GB], ['home-files', '9300', '30']);
    assert.equal(parseEnv(readFileSync(join(dir, 'hosting.env'), 'utf8')).ADMIN_TOKEN, token);
    assert.match(second.stdout, /existing administrator token was kept/);
    const piped = spawnSync(process.execPath, [script.pathname, '--dir', dir, '--no-start', '--plain'], { input: '\n\n\n\n\n\n', encoding: 'utf8' });
    assert.equal(piped.status, 0, piped.stderr);
    assert.match(piped.stdout, /Step 1 of 5: Instance name/);
    const bad = run(['--yes', '--port', '22']);
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /port/);
    assert.ok(!existsSync(join(dir, 'tunnel.env')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
