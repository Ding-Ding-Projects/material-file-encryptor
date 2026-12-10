import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { registryVerificationDestination } from '../src/main/registry-verification.js';
import { HUB_DRIVE_METHODS } from '../src/main/hub-drive-requests.js';
test('normal profiles cannot select a test registry', () => {
  assert.equal(registryVerificationDestination({ argv: [], verificationMode: false }), null);
  const argv = ['--registry-test-endpoint=http://127.0.0.1:15221'];
  assert.throws(() => registryVerificationDestination({ argv, verificationMode: false, profile: os.tmpdir() }));
  assert.throws(() => registryVerificationDestination({ argv, verificationMode: true, profile: 'relative' }));
});
test('explicit isolated verification admits loopback only without registry credentials', () => {
  const options = { verificationMode: true, profile: path.join(os.tmpdir(), 'registry-verification') };
  assert.deepEqual(registryVerificationDestination({ ...options, argv: ['--registry-test-endpoint=http://127.0.0.1:15221'] }), { endpoint: 'http://127.0.0.1:15221', testOnly: true });
  for (const endpoint of ['http://192.168.1.1', 'https://registry-1.docker.io', 'http://127.0.0.1/path', 'http://user:pass@127.0.0.1'])
    assert.throws(() => registryVerificationDestination({ ...options, argv: [`--registry-test-endpoint=${endpoint}`] }));
  assert.throws(() => registryVerificationDestination({ ...options, argv: ['--registry-test-endpoint=http://127.0.0.1', '--registry-test-endpoint=http://localhost'] }));
});

test('verification never dispatches real registry account or drive methods, even with a loopback transport', async () => {
  const source = await fs.readFile(new URL('../src/main/main.js', import.meta.url), 'utf8');
  const loginStart = source.indexOf("  if (['registryLoginStatus'"), loginEnd = source.indexOf('  if (APPEARANCE_METHODS', loginStart);
  const hubStart = source.indexOf('  if (HUB_DRIVE_METHODS.has(method))'), hubEnd = source.indexOf('  if (REGISTRY_METHODS.has(method))', hubStart);
  assert.ok(loginStart >= 0 && loginEnd > loginStart && hubStart >= 0 && hubEnd > hubStart);
  const calls = [], methods = ['registryLoginStatus', 'recheckRegistryLogin', 'startRegistryLogin', 'cancelRegistryLogin', 'openRegistryLoginPage'];
  const registryLogin = Object.fromEntries(['status', 'recheck', 'start', 'cancel', 'openPage'].map(name => [name, async () => { calls.push(name); return {}; }]));
  function make(verificationMode, testMode, registryTestDestination) {
    return vm.runInNewContext(`async function dispatch(method,params={}) { ${source.slice(loginStart, loginEnd)} ${source.slice(hubStart, hubEnd)} } dispatch`, {
      registryLogin, HUB_DRIVE_METHODS, hubDrive: async () => { calls.push('drive'); return {}; }, helper: {},
      verificationMode, testMode, registryTestDestination, quitPending: false, shuttingDown: false, updateInstallLease: false,
    });
  }
  const loopback = { endpoint: 'http://127.0.0.1:15221', testOnly: true };
  for (const dispatch of [make(true, false, loopback), make(false, true, loopback), make(true, false, null)]) {
    for (const method of [...methods, ...HUB_DRIVE_METHODS]) await assert.rejects(dispatch(method), /not available in verification runs/);
  }
  assert.deepEqual(calls, [], 'verification must not reach a real-provider handler');
  const normal = make(false, false, null);
  for (const method of methods) await normal(method);
  await normal('hubCatalogStart');
  assert.deepEqual(calls, ['status', 'recheck', 'start', 'cancel', 'openPage', 'drive']);
});
