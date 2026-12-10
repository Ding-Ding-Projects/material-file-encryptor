import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createApprovalTunnels, tunnelArgs, validateTunnel, quickTunnelUrl, CLOUDFLARED_IMAGE} from '../src/main/whitelist-approval-tunnel.js';

const fakeDocker = ({runCode = 0, logs = ['INF |  https://calm-river-1234.trycloudflare.com  |']} = {}) => {
  const calls = [];
  const docker = async (args, {env = {}, onLine = () => {}} = {}) => {
    calls.push({args, env});
    if (args[0] === 'run') return runCode;
    if (args[0] === 'logs') { for (const line of logs) onLine(line); return 0; }
    return 0;
  };
  return {docker, calls};
};
const page = ok => async url => ({ok, text: async () => ok ? '<title>Join Survival</title>Approval code' : 'nope', url});

test('tunnel arguments forward only the approval port, pin the image, and keep the token out of the command line', () => {
  const quick = tunnelArgs({name: 'mfe-approval-server-1', port: 8170, mode: 'quick'});
  assert.ok(quick.includes(CLOUDFLARED_IMAGE) && quick.includes('http://host.docker.internal:8170'));
  assert.ok(quick.includes('--read-only') && !quick.includes('--restart'));
  const named = tunnelArgs({name: 'mfe-approval-server-1', port: 8170, mode: 'named'});
  assert.deepEqual(named.slice(named.indexOf('-e'), named.indexOf('-e') + 2), ['-e', 'TUNNEL_TOKEN']);
  assert.ok(!named.some(arg => /eyJ/.test(arg)));
  assert.throws(() => tunnelArgs({name: 'x; rm -rf /', port: 8170, mode: 'quick'}), /Invalid/);
  assert.throws(() => validateTunnel({mode: 'named', token: 'short', publicUrl: 'https://join.example.com'}), /token/);
  assert.throws(() => validateTunnel({mode: 'named', token: 'e'.repeat(40), publicUrl: 'https://join.example.com/approve'}), /no path/);
  assert.throws(() => validateTunnel({mode: 'ftp'}), /Choose/);
  assert.equal(quickTunnelUrl('a\n https://one-two.trycloudflare.com \n https://three.trycloudflare.com'), 'https://three.trycloudflare.com');
});

test('a quick tunnel is shown only after its address answers with the approval page, and stopped otherwise', async () => {
  const ok = fakeDocker();
  const tunnels = createApprovalTunnels({docker: ok.docker, fetchImpl: page(true), wait: async () => {}, tries: 3});
  const started = await tunnels.start('server-1', 8170, {mode: 'quick'});
  assert.deepEqual([started.mode, started.url, started.error], ['quick', 'https://calm-river-1234.trycloudflare.com/approve', null]);
  assert.deepEqual(ok.calls.map(c => c.args[0]), ['rm', 'run', 'logs']);
  assert.deepEqual(await tunnels.stop('server-1'), {mode: 'none'});
  assert.deepEqual(tunnels.status('server-1'), {mode: 'none'});

  const silent = fakeDocker();
  const broken = createApprovalTunnels({docker: silent.docker, fetchImpl: page(false), wait: async () => {}, tries: 2});
  await assert.rejects(broken.start('server-1', 8170, {mode: 'quick'}), /did not answer with the approval page/);
  assert.equal(silent.calls.at(-1).args[0], 'rm', 'an unchecked tunnel is removed');
  assert.match(broken.status('server-1').error, /stopped/);

  const noUrl = fakeDocker({logs: ['starting']});
  await assert.rejects(createApprovalTunnels({docker: noUrl.docker, fetchImpl: page(true), wait: async () => {}, tries: 2}).start('server-1', 8170, {mode: 'quick'}), /no address/);
  const noDocker = fakeDocker({runCode: null});
  await assert.rejects(createApprovalTunnels({docker: noDocker.docker, fetchImpl: page(true), wait: async () => {}}).start('server-1', 8170, {mode: 'quick'}), /not installed or not running/);
});

test('a named tunnel passes the token only through the environment and checks the operator address', async () => {
  const named = fakeDocker({logs: []});
  const seen = [];
  const tunnels = createApprovalTunnels({docker: named.docker, fetchImpl: async url => { seen.push(url); return {ok: true, text: async () => 'Approval code'}; }, wait: async () => {}, tries: 2});
  const token = 'eyJ' + 'a'.repeat(60);
  const started = await tunnels.start('server-1', 8170, {mode: 'named', token, publicUrl: 'https://join.example.com/'});
  assert.equal(started.url, 'https://join.example.com/approve');
  const run = named.calls.find(c => c.args[0] === 'run');
  assert.deepEqual(run.env, {TUNNEL_TOKEN: token});
  assert.ok(!run.args.includes(token));
  assert.deepEqual(seen, ['https://join.example.com/approve']);
  assert.ok(!JSON.stringify(tunnels.status('server-1')).includes(token), 'the status never carries the token');
  await tunnels.closeAll();
  assert.deepEqual(tunnels.status('server-1'), {mode: 'none'});
});

test('the desktop wires the tunnel through the server manager and stops every tunnel when the app closes', () => {
  const services = readFileSync(new URL('../src/main/feature-services.js', import.meta.url), 'utf8');
  assert.match(services, /action==='setApprovalTunnel'/);
  assert.match(services, /await approvalTunnels\.closeAll\(\)/);
  assert.match(services, /tunnel:approvalTunnels\.status\(result\.serverId\)/);
  const validation = readFileSync(new URL('../src/main/validation.js', import.meta.url), 'utf8');
  assert.match(validation, /'setApprovalTunnel'\]/);
});
