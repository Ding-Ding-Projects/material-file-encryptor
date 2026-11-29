import { execFile, spawn } from 'node:child_process';
import { Writable } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import path from 'node:path';
import os from 'node:os';
import { promisify } from 'node:util';
import { createRegistryHosting, validateRegistryHostingRequest } from '../src/main/file-hosting/registry-hosting.js';

const argv = process.argv.slice(2);
if (argv.includes('--help')) {
  console.log('host.bat [--detached|--logs] [--settings-stdin]');
  console.log('When using --settings-stdin, pass one JSON configuration object through standard input.');
  process.exit(0);
}

let hidden = false;
const terminal = new Writable({ write(chunk, encoding, done) {
  if (!hidden) stdout.write(chunk, encoding);
  done();
} });
terminal.isTTY = stdout.isTTY;
const configured = argv.includes('--settings-stdin');
const ask = configured ? null : createInterface({ input: stdin, output: terminal, terminal: Boolean(stdin.isTTY && stdout.isTTY) });
const service = createRegistryHosting({ root: path.join(process.env.LOCALAPPDATA || os.homedir(), 'MaterialFileEncryptor-RegistryHosting'), exec: promisify(execFile), spawn });

try {
  if (new Set(argv).size !== argv.length || argv.some(value => !['--detached', '--logs', '--settings-stdin'].includes(value)) || argv.includes('--detached') && argv.includes('--logs') || configured && argv.includes('--logs')) throw new Error('Choose one hosting mode. Use --help for usage.');
  if (!configured && !stdin.isTTY) throw new Error('Open an interactive terminal or pass settings through --settings-stdin.');
  let mode = argv.includes('--logs') ? '2' : '1';
  if (!argv.length) mode = (await ask.question('1. Start and exit  2. Start and view logs [1]: ')).trim() || '1';
  if (!['1', '2'].includes(mode)) throw new Error('Choose 1 or 2.');
  let settings;
  if (configured) {
    let input = '';
    for await (const chunk of stdin) {
      input += chunk;
      if (Buffer.byteLength(input) > 16384) throw new Error('Registry settings exceed the input limit.');
    }
    try { settings = JSON.parse(input); } catch { throw new Error('Enter a valid registry settings object.'); }
  } else {
    const selected = (await ask.question('1. This computer  2. SSH host  3. Amazon ECR [1]: ')).trim() || '1';
    const target = { 1: 'local', 2: 'ssh', 3: 'ecr' }[selected];
    if (!target) throw new Error('Choose one of the three listed targets.');
    const port = Number((await ask.question('Dashboard HTTPS port [8793]: ')).trim() || '8793');
    settings = { target, port };
    if (target === 'ssh') {
      settings.sshHost = (await ask.question('Private IPv4 address: ')).trim();
      settings.sshUser = (await ask.question('SSH user: ')).trim();
    }
    if (target === 'ecr') {
      settings.profile = (await ask.question('AWS profile [default]: ')).trim() || 'default';
      settings.region = (await ask.question('AWS region: ')).trim();
      settings.repository = (await ask.question('Private ECR repository name: ')).trim();
      console.log('The AWS operation may incur service and storage charges.');
    }
    async function password(prompt) {
      stdout.write(prompt);
      hidden = true;
      try { return await ask.question(''); }
      finally { hidden = false; stdout.write('\n'); }
    }
    settings.password = await password('Create the registry password: ');
    if (settings.password !== await password('Confirm the password: ')) throw new Error('Passwords differ.');
  }
  const result = await service.registryHostStart(validateRegistryHostingRequest('registryHostStart', settings));
  console.log(`Dashboard: ${result.url}`);
  console.log(`Verified: ${result.verifiedAt}`);
  console.log(`CA fingerprint: ${result.caFingerprint}`);
  if (result.registry) console.log(`ECR repository: ${result.registry}`);
  if (mode === '2') {
    let selected = 'gateway';
    while (true) {
      process.stdout.write((await service.logs(result.id, selected)) + '\n');
      const action = (await ask.question('[Enter] Refresh  [G] Gateway  [R] Registry  [Q] Leave logs: ')).trim().toLowerCase();
      if (action === 'q') break;
      if (action === 'g') selected = 'gateway';
      if (action === 'r' && result.target !== 'ecr') selected = 'registry';
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  ask?.close();
}
