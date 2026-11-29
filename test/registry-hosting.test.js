import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough, Writable } from 'node:stream';
import test from 'node:test';
import { createRegistryHosting, validateRegistryHostingRequest } from '../src/main/file-hosting/registry-hosting.js';

const password = 'synthetic fixture password';
const base = { target: 'local', port: 28793, password };

test('registry hosting admits only known targets and validated per-target fields', () => {
  assert.deepEqual(validateRegistryHostingRequest('registryHostStart', base), base);
  const ssh = validateRegistryHostingRequest('registryHostStart', { ...base, target: 'ssh', sshHost: '10.42.0.3', sshUser: 'tester' });
  assert.deepEqual(ssh.ssh, { host: '10.42.0.3', user: 'tester', port: 22 });
  const ecr = { ...base, target: 'ecr', region: 'us-east-1', profile: 'test-profile', repository: 'test/storage' };
  assert.deepEqual(validateRegistryHostingRequest('registryHostStart', ecr), ecr);
  for (const input of [
    { ...base, password: 'aaa\nbbbbccccdddd' }, { ...base, port: 80 }, { ...base, target: 'custom' },
    { ...base, target: 'ssh', sshHost: '8.8.8.8', sshUser: 'tester' },
    { ...base, target: 'ssh', sshHost: '192.168.1.256', sshUser: 'tester' },
    { ...ecr, profile: '--debug' }, { ...ecr, repository: '../escape' }, { ...ecr, region: 'localhost' },
  ]) assert.throws(() => validateRegistryHostingRequest('registryHostStart', input));
  assert.throws(() => validateRegistryHostingRequest('registryHostStop', { id: '../../../existing' }));
});

test('local and ECR setup prepare HTTPS routing and pass the password only on standard input', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-registry-hosting-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const actual = [];
  const rawInput = [];
  const hash = '$2a$12$' + 'x'.repeat(53);
  const exec = async (name, args) => {
    actual.push([name, args]);
    if (name === 'docker' && args[0] === 'context') return { stdout: 'npipe:////./pipe/dockerDesktopLinuxEngine' };
    if (name === 'docker' && args.includes('up')) throw new Error('Synthetic Docker start failure');
    if (name === 'aws' && args[0] === 'sts') return { stdout: JSON.stringify({ Account: '123456789012' }) };
    if (name === 'aws' && args[1] === 'describe-repositories') throw Object.assign(new Error('Synthetic lookup'), { stderr: 'RepositoryNotFoundException' });
    if (name === 'aws' && args[1] === 'create-repository') return { stdout: JSON.stringify({ repository: { repositoryUri: '123456789012.dkr.ecr.us-east-1.amazonaws.com/test/storage' } }) };
    return { stdout: '' };
  };
  const spawn = (name, args) => {
    actual.push([name, args]);
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stdin = new Writable({ write(chunk, _, cb) { rawInput.push(chunk.toString()); cb(); } });
    child.stdin.once('finish', () => { child.stdout.end(hash); child.emit('close', 0); });
    return child;
  };
  const service = createRegistryHosting({ root, exec, spawn, interfaces: () => ({ ethernet: [{ family: 'IPv4', internal: false, address: '192.168.12.34' }] }) });
  await assert.rejects(service.registryHostStart(base), /Could not start the registry gateway/);
  await assert.rejects(service.registryHostStart({ ...base, target: 'ecr', region: 'us-east-1', profile: 'test', repository: 'test/storage' }), /Could not start the registry gateway/);
  const rows = await service.registryHostList();
  assert.deepEqual(rows.map(row => row.target).sort(), ['ecr', 'local']);
  assert.deepEqual(rawInput, [`${password}\n`, `${password}\n`]);
  assert.ok(!JSON.stringify(actual).includes(password));
  const aws = actual.filter(([name]) => name === 'aws').map(([, args]) => args);
  assert.equal(aws.length, 3);
  assert.ok(aws[2].includes('IMMUTABLE'));
  assert.ok(aws[2].includes('encryptionType=AES256'));
  for (const item of rows) {
    const directory = path.join(root, item.id);
    const [config, state, detail] = await Promise.all(['Caddyfile', 'instance.json', 'dashboard/registry.json'].map(name => fs.readFile(path.join(directory, name), 'utf8')));
    assert.ok(![config, state, detail].some(content => content.includes(password)));
    assert.match(config, /tls internal/);
    assert.match(config, /basic_auth/);
    assert.equal(config.includes('reverse_proxy @registry registry:5000'), item.target === 'local');
  }
  await service.registryHostStop({ id: rows[0].id });
  assert.ok(actual.at(-1)[1].includes('stop'));
  assert.equal((await service.registryHostList()).length, 2);
});

test('SSH setup uses one reviewed host and sends credentials only through its standard input', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-registry-ssh-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const argumentsUsed = [];
  const hash = '$2a$12$' + 'x'.repeat(53);
  let receivedPassword = false;
  function spawn(name, args) {
    assert.equal(name, 'ssh');
    argumentsUsed.push(args);
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stdin = new Writable({ write(chunk, _, done) {
      const hashing = args.at(-1).includes("'hash-password'");
      if (hashing) { assert.equal(chunk.toString(), password + '\n'); receivedPassword = true; }
      else assert.ok(!chunk.toString().includes(password));
      done();
    } });
    child.stdin.once('finish', () => { child.stdout.end(hash); child.emit('close', 0); });
    return child;
  }
  const service = createRegistryHosting({ root, spawn, exec: async (name, args) => {
    assert.equal(name, 'ssh');
    argumentsUsed.push(args);
    if (args.at(-1).includes("'up'")) throw new Error('Synthetic start failure');
    return { stdout: "unix:///var/run/docker.sock" };
  } });
  const target = validateRegistryHostingRequest('registryHostStart', { ...base, target: 'ssh', sshHost: '192.168.44.22', sshUser: 'tester' });
  await assert.rejects(service.registryHostStart(target), /Could not start the registry gateway/);
  assert.ok(receivedPassword);
  assert.ok(!JSON.stringify(argumentsUsed).includes(password));
  assert.ok(argumentsUsed.every(args => args.includes('StrictHostKeyChecking=yes') && args.includes('192.168.44.22')));
});
