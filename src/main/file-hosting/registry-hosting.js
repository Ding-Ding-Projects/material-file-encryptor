import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { X509Certificate, randomUUID } from 'node:crypto';
import { request } from 'node:https';
import { setTimeout as sleep } from 'node:timers/promises';
import { shellQuote, sshBaseArgs } from '../../features/server-manager/launch-plans.js';
import { HOSTING_ROOT, lanAddress } from './hosting-plan.js';

const source = path.join(HOSTING_ROOT, 'registry');
const identifier = /^[a-f0-9]{32}$/;
const privateV4 = /^(?:127\.0\.0\.1|(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)(?:\d{1,3}\.)?\d{1,3}\.\d{1,3})$/;
const regionName = /^[a-z]{2}(?:-[a-z][a-z0-9]*){1,3}-[1-9]\d?$/;
const profileName = /^[A-Za-z0-9_][\w.-]{0,63}$/;
const repositoryName = /^[a-z][a-z0-9]*(?:[._/-][a-z0-9]+)*$/;
const gatewayImage = 'caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d';
const desktopCommands = { start: 'registryHostStart', list: 'registryHostList', stop: 'registryHostStop', certificate: 'registryHostShowCertificate' };
export const REGISTRY_HOSTING_METHODS = new Set(Object.values(desktopCommands));
const invalid = () => new Error('Check the registry hosting settings.');

export function validateRegistryHostingRequest(method, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  if (method === desktopCommands.list && !Object.keys(value).length) return {};
  if ([desktopCommands.stop, desktopCommands.certificate].includes(method) && Object.keys(value).length === 1 && typeof value.id === 'string' && identifier.test(value.id)) return { id: value.id };
  if (method !== desktopCommands.start || Object.keys(value).some(key => !['target', 'port', 'password', 'sshHost', 'sshUser', 'region', 'profile', 'repository'].includes(key))) throw invalid();
  const { target, port, password } = value;
  if (!['local', 'ssh', 'ecr'].includes(target) || !Number.isInteger(port) || port < 1024 || port > 65535 || typeof password !== 'string' || !/^[\x20-\x7e]{12,72}$/.test(password) || !password.trim()) throw invalid();
  const settings = { target, port, password };
  if (target === 'ssh') {
    if (!validAddress(value.sshHost) || value.sshHost === '127.0.0.1' || typeof value.sshUser !== 'string') throw invalid();
    settings.ssh = { host: value.sshHost, user: value.sshUser, port: 22 };
    sshBaseArgs(settings.ssh);
  }
  if (target === 'ecr') {
    if (typeof value.region !== 'string' || !regionName.test(value.region) || typeof value.profile !== 'string' || !profileName.test(value.profile) || typeof value.repository !== 'string' || !repositoryName.test(value.repository) || value.repository.length < 2 || value.repository.length > 128) throw invalid();
    Object.assign(settings, { region: value.region, profile: value.profile, repository: value.repository });
  }
  return settings;
}

function validAddress(value) {
  return typeof value === 'string' && privateV4.test(value) && value.split('.').length === 4 && value.split('.').every(part => /^0$|^[1-9]\d{0,2}$/.test(part) && Number(part) < 256);
}

function gatewayConfig(hash, target) {
  if (!/^\$2[aby]\$\d{2}\$[A-Za-z0-9./]{53}$/.test(hash)) throw new Error('The registry gateway did not return a valid password hash.');
  const proxy = target === 'ecr' ? '' : `
  @registry path /v2 /v2/*
  reverse_proxy @registry registry:5000 {
    header_up -Authorization
  }`;
  return `{
  admin off
  skip_install_trust
  auto_https disable_redirects
}
https://{$REGISTRY_HOST} {
  tls internal
  basic_auth {
    registry ${hash}
  }
  header {
    Cache-Control "no-store"
    X-Content-Type-Options "nosniff"
    Content-Security-Policy "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
  }${proxy}
  root * /srv
  file_server
}
`;
}

const docker = { timeout: 120000, maxBuffer: 65536, windowsHide: true };
const localDockerEnvironment = Object.fromEntries(Object.entries(process.env).filter(([key]) => !['DOCKER_HOST', 'DOCKER_CONTEXT'].includes(key.toUpperCase())));
const location = item => `https://${item.host}:${item.port}`;

function checkHttps(url, certificate, authorization) {
  return new Promise((resolve, reject) => {
    const headers = authorization ? { Authorization: authorization } : {};
    const connection = request(url, { ca: certificate, headers, signal: AbortSignal.timeout(4500) }, response => {
      response.resume();
      resolve(response.statusCode);
    });
    connection.on('error', reject);
    connection.end();
  });
}

export function createRegistryHosting({ root, exec, spawn, showCertificate, interfaces = os.networkInterfaces }) {
  let deploying = false;
  const itemDir = item => path.join(root, item.id);
  const remote = item => `material-file-encryptor-registry-${item.id}`;
  const compose = item => ['compose', '--project-name', `mfe-registry-${item.id}`, ...(item.target === 'ecr' ? [] : ['--profile', 'self-hosted'])];
  const ssh = (item, command) => [...sshBaseArgs(item.ssh), command];
  const remoteDocker = args => 'env -u DOCKER_HOST -u DOCKER_CONTEXT docker ' + args.map(shellQuote).join(' ');
  const onHost = (item, args, cwd = itemDir(item)) => item.ssh ? exec('ssh', ssh(item, `cd ${shellQuote(remote(item))} && ${remoteDocker(args)}`), docker) : exec('docker', args, { ...docker, cwd, env: localDockerEnvironment });

  function standardInput(command, args, input, cwd) {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, { cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], signal: AbortSignal.timeout(30000), env: command === 'docker' ? localDockerEnvironment : process.env });
      let result = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', chunk => {
        result += chunk;
        if (result.length > 4096) { child.stdout.pause(); child.kill(); }
      });
      child.once('error', reject);
      child.once('close', code => code === 0 ? resolve(result.trim()) : reject(new Error('Registry provisioning command did not complete.')));
      child.stdin.on('error', reject);
      child.stdin.end(input);
    });
  }

  async function writeHost(item, name, contents) {
    if (!item.ssh) return fs.writeFile(path.join(itemDir(item), name), contents, { flag: 'wx', mode: 0o600 });
    return standardInput('ssh', ssh(item, `umask 077 && cd ${shellQuote(remote(item))} && set -C && head -c 1048577 > ${shellQuote(name)}`), contents);
  }

  async function amazonRepository(item) {
    const aws = async args => {
      const result = await exec('aws', [...args, '--region', item.region, '--profile', item.profile, '--output', 'json', '--no-cli-pager'], {
        ...docker, timeout: 30000, env: { ...process.env, AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: 'true' },
      });
      return JSON.parse(result.stdout);
    };
    const account = (await aws(['sts', 'get-caller-identity'])).Account;
    if (!/^\d{12}$/.test(account ?? '')) throw new Error('AWS did not return a valid account identity.');
    let repository;
    try {
      repository = (await aws(['ecr', 'describe-repositories', '--registry-id', account, '--repository-names', item.repository])).repositories?.[0];
    } catch (error) {
      if (!String(error.stderr ?? '').includes('RepositoryNotFoundException')) throw error;
      try {
        repository = (await aws(['ecr', 'create-repository', '--registry-id', account, '--repository-name', item.repository, '--image-tag-mutability', 'IMMUTABLE', '--encryption-configuration', 'encryptionType=AES256'])).repository;
      } catch (creationError) {
        if (!String(creationError.stderr ?? '').includes('RepositoryAlreadyExistsException')) throw creationError;
        repository = (await aws(['ecr', 'describe-repositories', '--registry-id', account, '--repository-names', item.repository])).repositories?.[0];
      }
    }
    const expected = `${account}.dkr.ecr.${item.region}.amazonaws.com${item.region.startsWith('cn-') ? '.cn' : ''}/${item.repository}`;
    if (repository?.repositoryUri !== expected) throw new Error('The repository response did not match the chosen AWS account and region.');
    return expected;
  }

  async function start({ password, ...settings }) {
    if (deploying) throw new Error('Registry setup is already running.');
    const host = settings.ssh?.host ?? lanAddress(interfaces());
    if (!validAddress(host)) throw new Error('A private LAN address is required to host the registry dashboard.');
    const item = { ...settings, host, id: randomUUID().replaceAll('-', ''), startedAt: new Date().toISOString() };
    const { ssh: _host, profile: _profile, ...publicItem } = item;
    let stage = 'prepare the instance';
    deploying = true;
    try {
      await fs.mkdir(root, { recursive: true });
      await fs.mkdir(itemDir(item));
      await fs.mkdir(path.join(itemDir(item), 'dashboard'));
      await fs.writeFile(path.join(itemDir(item), 'instance.json'), JSON.stringify(item), { flag: 'wx', mode: 0o600 });
      if (item.ssh) await exec('ssh', ssh(item, `umask 077 && mkdir ${shellQuote(remote(item))} && cd ${shellQuote(remote(item))} && mkdir dashboard`), docker);
      stage = 'check Docker and Compose';
      const endpoint = (await onHost(item, ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'])).stdout.trim();
      if (!/^unix:\/\/\/[^\r\n]+$/.test(endpoint) && !/^npipe:\/\/\/\/\.\/pipe\/[A-Za-z0-9._-]+$/.test(endpoint)) throw new Error('Select a Docker context local to the chosen host.');
      await onHost(item, ['version', '--format', '{{.Server.Version}}']);
      await onHost(item, ['compose', 'version']);
      stage = 'pull the registry images';
      await writeHost(item, 'compose.yaml', await fs.readFile(path.join(source, 'compose.yaml')));
      await writeHost(item, '.env', `REGISTRY_HOST=${host}\nREGISTRY_PORT=${item.port}\n`);
      await onHost(item, [...compose(item), 'pull']);
      stage = 'configure registry authentication';
      const hashArgs = ['run', '--rm', '-i', '--network', 'none', '--pull', 'never', gatewayImage, 'caddy', 'hash-password'];
      const hash = item.ssh ? await standardInput('ssh', ssh(item, remoteDocker(hashArgs)), `${password}\n`) : await standardInput('docker', hashArgs, `${password}\n`, itemDir(item));
      await writeHost(item, 'Caddyfile', gatewayConfig(hash, item.target));
      for (const file of ['index.html', 'dashboard.css', 'dashboard.js']) await writeHost(item, `dashboard/${file}`, await fs.readFile(path.join(source, file)));
      stage = 'prepare the private AWS repository';
      const registry = item.target === 'ecr' ? await amazonRepository(item) : null;
      await writeHost(item, 'dashboard/registry.json', JSON.stringify({ target: item.target, repository: registry, region: item.region }));
      stage = 'start the registry gateway';
      await onHost(item, [...compose(item), 'up', '-d', '--pull', 'never']);
      stage = 'verify HTTPS and authentication';
      const authorization = `Basic ${Buffer.from(`registry:${password}`).toString('base64')}`;
      for (let attempt = 0; attempt < 12; attempt++) {
        let certificate;
        try {
          certificate = (await onHost(item, [...compose(item), 'exec', '-T', 'gateway', 'head', '-c', '4096', '/data/caddy/pki/authorities/local/root.crt'])).stdout;
          const inspected = new X509Certificate(certificate);
          if (!inspected.ca) throw new Error('Invalid certificate authority.');
          const url = location(item);
          const [anonymous, dashboard, registryCheck] = await Promise.all([checkHttps(`${url}/registry.json`, certificate), checkHttps(`${url}/registry.json`, certificate, authorization), item.target === 'ecr' ? Promise.resolve(200) : checkHttps(`${url}/v2/`, certificate, authorization)]);
          if (anonymous !== 401 || dashboard !== 200 || registryCheck !== 200) throw new Error('Registry health is unverified.');
          await fs.writeFile(path.join(itemDir(item), 'registry-ca.crt'), certificate, { flag: 'wx', mode: 0o600 });
          return { ...publicItem, url, registry, verifiedAt: new Date().toISOString(), caFingerprint: inspected.fingerprint256 };
        } catch {
          if (attempt < 11) await sleep(750);
        }
      }
      throw new Error('Registry HTTPS verification did not finish.');
    } catch {
      throw new Error(`Could not ${stage}. The instance record is retained so you can stop a partially started service.`);
    } finally {
      deploying = false;
    }
  }

  async function read(id) {
    if (!identifier.test(id)) throw invalid();
    const item = JSON.parse(await fs.readFile(path.join(root, id, 'instance.json'), 'utf8'));
    if (item.id !== id || !validAddress(item.host) || !['local', 'ssh', 'ecr'].includes(item.target) ||
        !Number.isInteger(item.port) || item.port < 1024 || item.port > 65535 || Boolean(item.ssh) !== (item.target === 'ssh')) throw invalid();
    if (item.ssh && (item.ssh.host !== item.host || item.ssh.port !== 22)) throw invalid();
    return item;
  }

  async function list() {
    const entries = await fs.readdir(root, { withFileTypes: true }).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
    return Promise.all(entries.filter(entry => entry.isDirectory() && identifier.test(entry.name)).map(async ({ name: id }) => {
      const item = await read(id);
      const certificate = path.join(itemDir(item), 'registry-ca.crt');
      const caFingerprint = await fs.readFile(certificate).then(bytes => new X509Certificate(bytes).fingerprint256).catch(() => null);
      return { id, target: item.target, url: location(item), startedAt: item.startedAt, caFingerprint };
    }));
  }

  async function stop({ id }) {
    if (deploying) throw new Error('Wait for registry setup to finish before stopping it.');
    const item = await read(id);
    try { await onHost(item, [...compose(item), 'stop']); }
    catch { throw new Error('Could not stop the registry. Its files and storage were retained.'); }
    return { stopped: true };
  }

  async function certificate({ id }) {
    const item = await read(id);
    const file = path.join(itemDir(item), 'registry-ca.crt');
    await fs.access(file);
    showCertificate(file);
    return { shown: true };
  }

  async function logs(id, service) {
    const item = await read(id);
    if (service !== 'gateway' && (service !== 'registry' || item.target === 'ecr')) throw invalid();
    const result = await onHost(item, [...compose(item), 'logs', '--no-color', '--tail', '50', service]);
    return result.stdout;
  }

  return { busy: () => deploying, logs, [desktopCommands.start]: start, [desktopCommands.list]: list, [desktopCommands.stop]: stop, [desktopCommands.certificate]: certificate };
}
