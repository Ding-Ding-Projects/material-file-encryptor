import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {compatibilityMatrix, combinationGap, GUEST_IDS, PROVIDER_IDS, hostPrerequisites, atLeast} from '../src/features/vm-manager/catalog.js';
import {buildPlan} from '../src/features/vm-manager/plan.js';
import {validateDomain, parseHealth, guestBootstrapScript} from '../src/features/vm-manager/domain-controller.js';
import {windowsSetupFiles, linuxSetupFiles, assertNoSecrets} from '../src/features/vm-manager/answer-files.js';
import {buildFatImage, readFatImage} from '../src/features/vm-manager/fat-image.js';
import {digestFor, evaluateHost} from '../src/features/vm-manager/prerequisites.js';
import {virtualboxCreateSteps, vmwareVmx, reconfigureVmx, flatVmdkDescriptor, parseVirtualBoxSnapshots, OWNER_KEY} from '../src/features/vm-manager/providers.js';
import {createVmManagerService, newCredential, newSshKeyPair, encodePowerShell} from '../src/features/vm-manager/service.js';
import {createCredentialVault} from '../src/main/vm-manager-host.js';

const baseFolder = 'C:\\Users\\a\\AppData\\Roaming\\mfe\\virtual-machines';
const id = 'vm-11111111-2222-3333-4444-555555555555';
const plan = (input, extra = {}) => buildPlan({provider: 'virtualbox', guest: 'ubuntu-server', name: 'lab1', ...input}, {records: [], id, baseFolder, ...extra});

test('every provider and guest combination is listed, and gaps carry their reason', () => {
  const matrix = compatibilityMatrix();
  assert.equal(matrix.length, PROVIDER_IDS.length * GUEST_IDS.length);
  assert.deepEqual(GUEST_IDS, ['windows-11', 'windows-server-core', 'windows-server-desktop', 'ubuntu-server', 'ubuntu-desktop', 'debian-server', 'debian-desktop']);
  const gaps = matrix.filter(row => !row.available);
  assert.deepEqual(gaps.map(row => `${row.provider}/${row.guest}`), ['vmware/windows-11']);
  assert.match(gaps[0].reason, /virtual TPM/);
  assert.equal(combinationGap('virtualbox', 'windows-11'), null);
  assert.ok(hostPrerequisites('virtualbox', 'windows-server-core').some(item => item.id === 'adds'));
  assert.ok(atLeast('7.1.4r165100', '7.0.0'));
  assert.ok(!atLeast('6.1.50', '7.0.0'));
});

test('plans validate sizes and refuse name, folder and port collisions', () => {
  const p = plan({});
  assert.equal(p.vmName, 'mfe-lab1-vm-11111');
  assert.equal(p.sshPort, 22220);
  assert.ok(p.folder.endsWith('\\mfe-lab1-vm-11111'));
  assert.throws(() => plan({name: '1bad'}), error => error.field === 'name');
  assert.throws(() => plan({memoryMb: 512}), /at least 1024/);
  assert.throws(() => plan({cpus: 99}), error => error.field === 'cpus');
  assert.throws(() => plan({memoryMb: 8192}, {hostMemoryMb: 8192}), /Leave at least 2 GB/);
  assert.throws(() => plan({}, {records: [{name: 'LAB1', vmName: 'x'}]}), /already uses this name/);
  assert.equal(plan({}, {records: [{name: 'other', vmName: 'y', sshPort: 22220}]}).sshPort, 22221);
  assert.throws(() => plan({provider: 'vmware', guest: 'windows-11'}), /virtual TPM/);
  assert.throws(() => plan({domainController: true, domain: {name: 'lab.internal'}}), /Only Windows Server/);
  const dc = plan({guest: 'windows-server-core', domainController: true, domain: {name: 'Lab.Internal'}});
  assert.deepEqual({...dc.domain}, {name: 'lab.internal', netbios: 'LAB', functionalLevel: 'Win2025', siteName: 'Default-First-Site-Name'});
  assert.equal(dc.sshPort, null);
});

test('domain values are validated and health reports are judged strictly', () => {
  assert.throws(() => validateDomain({name: 'single'}), /two parts/);
  assert.throws(() => validateDomain({name: 'contoso.com'}), /private suffix/);
  assert.throws(() => validateDomain({name: 'lab.test', netbios: 'WAY-TOO-LONG-NAME'}), /NetBIOS/);
  assert.throws(() => validateDomain({name: 'lab.test', functionalLevel: 'Win2003'}), /functional level/);
  const domain = validateDomain({name: 'lab.test'});
  const good = {phase: 'done', domain: 'lab.test', netbios: 'LAB', controller: 'MFE-DC.lab.test', services: [{name: 'NTDS', running: true}, {name: 'DNS', running: true}], srvRecords: 1, dcdiag: true};
  assert.equal(parseHealth(JSON.stringify(good), domain).healthy, true);
  const bad = parseHealth(JSON.stringify({...good, services: [{name: 'DNS', running: false}], dcdiag: false}), domain);
  assert.equal(bad.healthy, false);
  assert.match(bad.reason, /services not running: DNS; dcdiag reported failures/);
  assert.equal(parseHealth('nope', domain).healthy, false);
  const script = guestBootstrapScript({provider: 'virtualbox', recordId: id, domain});
  assert.match(script, /Install-ADDSForest -DomainName 'lab\.test' -DomainNetbiosName 'LAB'/);
  assert.match(script, /Resolve-DnsName -Type SRV/);
  assert.match(script, /VBoxControl\.exe/);
  assert.match(guestBootstrapScript({provider: 'vmware', recordId: id, domain}), /info-get guestinfo\.mfe\./);
});

test('answer files carry no credential, and the guard refuses any that would', () => {
  const credential = newCredential();
  assert.match(credential, /[A-Z]/); assert.match(credential, /[a-z]/); assert.match(credential, /[0-9]/); assert.match(credential, /[!#%+\-=?@]/);
  const win = windowsSetupFiles({plan: plan({guest: 'windows-server-desktop', domainController: true, domain: {name: 'lab.test'}}), imageName: 'Windows Server 2025 Standard Evaluation (Desktop Experience)'});
  assert.deepEqual(win.map(file => file.name), ['autounattend.xml', 'mfe-setup.ps1']);
  assert.ok(assertNoSecrets(win, [credential]));
  assert.match(win[0].content, /<Value>Windows Server 2025 Standard Evaluation \(Desktop Experience\)<\/Value>/);
  assert.doesNotMatch(win[0].content, /<(AdministratorPassword|AutoLogon|Password)\b/);
  const pair = newSshKeyPair('mfe-lab1');
  assert.match(pair.publicKey, /^ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA[A-Za-z0-9+/=]+ mfe-lab1$/);
  const linux = linuxSetupFiles({plan: plan({guest: 'debian-desktop', provider: 'vmware'}), publicKey: pair.publicKey});
  assert.ok(assertNoSecrets(linux, [pair.privateKey]));
  assert.match(linux[0].content, /lock_passwd: true/);
  assert.match(linux[0].content, /task-gnome-desktop/);
  assert.match(linux[0].content, /open-vm-tools-desktop/);
  assert.throws(() => assertNoSecrets([{name: 'user-data', content: 'x ' + credential}], [credential]), /would contain a credential/);
  assert.throws(() => assertNoSecrets([{name: 'user-data', content: 'chpasswd:\n  password: hunter2'}]), /password/);
  assert.throws(() => assertNoSecrets([{name: 'autounattend.xml', content: '<AutoLogon><Password>x</Password></AutoLogon>'}]), /password element/);
  assert.throws(() => linuxSetupFiles({plan: plan({}), publicKey: 'ssh-rsa nope'}), /Invalid public key/);
});

test('the setup disk is a FAT12 image whose long-named files read back exactly', () => {
  const files = [{name: 'autounattend.xml', content: 'é'.repeat(900)}, {name: 'user-data', content: '#cloud-config\n'}, {name: 'meta-data', content: ''}];
  const image = buildFatImage(files, {label: 'CIDATA'});
  assert.equal(image.length, 1474560);
  assert.equal(image.readUInt16LE(510), 0xaa55);
  assert.equal(image.toString('ascii', 54, 59), 'FAT12');
  const back = readFatImage(image);
  assert.equal(back.label, 'CIDATA');
  assert.deepEqual(back.files, files);
  assert.throws(() => buildFatImage([{name: 'big', content: 'x'.repeat(1500000)}]), /do not fit/);
});

test('provider steps tag ownership, take a baseline, and keep isolation settings', () => {
  const p = plan({});
  const files = {baseFolder, media: 'm.vmdk', serialLog: 's.log', systemDisk: 'd.vdi', setupDisk: 'setup.img', setupDiskVdi: 'setup.vdi'};
  const steps = virtualboxCreateSteps(p, files);
  assert.deepEqual(steps[1], ['setextradata', p.vmName, OWNER_KEY, id]);
  assert.ok(steps.some(args => args.includes('--nat-pf1') && args.includes('ssh,tcp,127.0.0.1,22220,,22')));
  assert.deepEqual(steps.at(-1).slice(0, 4), ['snapshot', p.vmName, 'take', 'mfe-before-first-start']);
  assert.ok(steps.some(args => args[0] === 'modifyvm' && args.includes('--clipboard-mode') && args.includes('disabled')));
  const win11 = virtualboxCreateSteps(plan({guest: 'windows-11', memoryMb: 4096, diskGb: 64}), {...files, media: 'w.iso'});
  assert.ok(win11.some(args => args.includes('--tpm-type')));
  assert.ok(win11.some(args => args.includes('additions')));
  const vmx = vmwareVmx(plan({provider: 'vmware', guest: 'debian-server'}), {...files, systemDisk: 'd.vmdk', setupDiskVmdk: 'setup.vmdk'});
  assert.match(vmx, /^guestinfo\.mfe\.owner = "vm-11111111/m);
  assert.match(vmx, /^isolation\.tools\.hgfs\.disable = "TRUE"/m);
  assert.match(vmx, /^ethernet0\.connectionType = "nat"/m);
  assert.match(reconfigureVmx(vmx, {cpus: 4, memoryMb: 8192}), /^numvcpus = "4"\r?$/m);
  assert.match(flatVmdkDescriptor('debian.raw', 2 * 1024 ** 3), /RW 4194304 FLAT "debian\.raw" 0/);
  assert.deepEqual(parseVirtualBoxSnapshots('SnapshotName="a"\nSnapshotUUID="x"\nSnapshotName-1="b"\n'), ['a', 'b']);
});

test('checksum lists and host verdicts are read strictly', () => {
  const digest = 'a'.repeat(64);
  assert.equal(digestFor(`${digest} *ubuntu-24.04-server-cloudimg-amd64.vmdk\n${'b'.repeat(64)} *other`, 'ubuntu-24.04-server-cloudimg-amd64.vmdk', 'sha256'), digest);
  assert.equal(digestFor(`${digest}  other`, 'missing', 'sha256'), null);
  const probe = {chocolatey: {present: true, version: '2.4.0'}, virtualbox: {cli: 'C:\\VBoxManage.exe', version: '7.1.4r1', signature: {status: 'Valid', subject: 'CN=Oracle America, Inc.'}, additions: 'C:\\a.iso'}};
  assert.equal(evaluateHost(probe, 'virtualbox').ready, true);
  assert.equal(evaluateHost({...probe, virtualbox: {...probe.virtualbox, signature: {status: 'NotSigned', subject: ''}}}, 'virtualbox').ready, false);
  assert.match(evaluateHost({...probe, virtualbox: {...probe.virtualbox, version: '6.1.0'}}, 'virtualbox').rows[1].detail, /older than 7\.0\.0/);
  assert.equal(evaluateHost(probe, 'vmware').ready, false);
});

test('off Windows the manager says it needs Windows and changes nothing', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-vm-'));
  const service = createVmManagerService({platform: 'linux', dataDirectory: dir, runCli: async () => { throw new Error('must not run'); }, powershell: async () => { throw new Error('must not run'); }, vault: {}});
  assert.deepEqual(await service.dispatch('capabilities'), {supported: false, reason: 'The virtual machine manager needs Windows: VMware Workstation and VirtualBox are managed on a Windows computer.'});
  await assert.rejects(service.dispatch('create', {provider: 'virtualbox', guest: 'ubuntu-server', name: 'lab'}), /needs Windows/);
  assert.equal((await service.dispatch('catalog')).matrix.length, 14);
  await assert.rejects(service.dispatch('remove', {id: 'nope'}), /needs Windows|Unsupported/);
  await assert.rejects(service.dispatch('format'), /Unsupported/);
});

/** A fake Windows host: VBoxManage keeps a small in-memory model and PowerShell answers the probe. */
function fakeHost(dir, {cancelElevation = false} = {}) {
  const calls = [], vms = new Map(), channel = new Map(), events = [], secrets = new Map();
  const probe = {elevated: false, memoryMb: 32768, freeDiskGb: 500, hyperV: false, chocolatey: {present: true, version: '2.4.0'},
    virtualbox: {cli: 'C:\\VBox\\VBoxManage.exe', version: '7.1.4', signature: {status: 'Valid', subject: 'CN=Oracle America, Inc.'}, additions: 'C:\\VBox\\VBoxGuestAdditions.iso', manager: 'C:\\VBox\\VirtualBox.exe', vmWindow: 'C:\\VBox\\VirtualBoxVM.exe', materialVirtualBox: {name: 'Material VirtualBox', version: '7.2.0'}},
    vmware: {cli: null}};
  const runCli = async (file, args) => {
    calls.push([file, ...args]);
    const [command, vm] = args;
    if (command === 'createvm') { vms.set(args[2], {state: 'poweroff', extra: {}, snapshots: []}); return {stdout: ''}; }
    const machine = vms.get(vm);
    if (command === 'setextradata') { machine.extra[args[2]] = args[3]; return {stdout: ''}; }
    if (command === 'getextradata') return {stdout: machine?.extra[args[2]] ? 'Value: ' + machine.extra[args[2]] : 'No value set!'};
    if (command === 'snapshot') {
      if (args[2] === 'take') { machine.snapshots.push(args[3]); return {stdout: ''}; }
      if (args[2] === 'list') return {stdout: machine.snapshots.map((name, index) => `SnapshotName${index ? '-' + index : ''}="${name}"`).join('\n')};
      if (args[2] === 'restore') return {stdout: ''};
    }
    if (command === 'startvm') {
      machine.state = 'running';
      // The guest reports on the serial port once cloud-init has finished.
      const serial = calls.findLast(call => call.includes('--uart-mode1') && call.includes(vm));
      if (serial) await fs.writeFile(serial[serial.indexOf('--uart-mode1') + 2], 'boot\nMFE-RESULT {"phase":"done","hostname":"lab","os":"Ubuntu 24.04.1 LTS","packages":"open-vm-tools=2"}\n');
      return {stdout: ''};
    }
    if (command === 'showvminfo') return machine ? {stdout: `VMState="${machine.state}"\nUUID="u"`} : Promise.reject(Object.assign(new Error('not found'), {stdout: ''}));
    if (command === 'controlvm') { machine.state = args[2] === 'poweroff' ? 'poweroff' : machine.state; return {stdout: ''}; }
    if (command === 'unregistervm') { vms.delete(vm); return {stdout: ''}; }
    if (command === 'guestproperty') {
      const [, sub, name, key, value] = args;
      if (sub === 'set') { channel.set(key, value); return {stdout: ''}; }
      if (sub === 'unset') { channel.delete(key); return {stdout: ''}; }
      if (sub === 'get') return {stdout: channel.has(key) ? 'Value: ' + channel.get(key) : 'No value set!'};
      void name;
    }
    return {stdout: ''};
  };
  const powershell = async (encoded, {elevated}) => {
    const script = Buffer.from(encoded, 'base64').toString('utf16le');
    if (elevated && cancelElevation) throw Object.assign(new Error('cancelled'), {cancelled: true});
    if (script.includes('TotalVisibleMemorySize')) return JSON.stringify({ok: true, result: probe});
    throw new Error('unexpected script');
  };
  const vault = {save: async (key, value) => { secrets.set(key, value); }, read: async key => secrets.get(key) ?? null, remove: async key => { secrets.delete(key); }};
  return {calls, vms, channel, events, secrets, probe, runCli, powershell, vault};
}
function fakeFetch(bytes) {
  const digest = createHash('sha256').update(bytes).digest('hex');
  return async url => {
    if (url.endsWith('SHA256SUMS')) return new Response(`${digest} *ubuntu-24.04-server-cloudimg-amd64.vmdk\n`, {status: 200});
    return Object.assign(new Response(bytes, {status: 200, headers: {'content-length': String(bytes.length)}}), {});
  };
}
async function finished(service, jobId) {
  for (let i = 0; i < 2000; i++) { const job = (await service.dispatch('jobs')).jobs.find(item => item.id === jobId); if (job.status !== 'running') return job; await new Promise(resolve => setTimeout(resolve, 5)); }
  const last = (await service.dispatch('jobs')).jobs.find(item => item.id === jobId);
  throw new Error('job did not finish: ' + JSON.stringify(last));
}

test('a VirtualBox Ubuntu guest is created end to end, owned, baselined, and its key is never exposed in records or events', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-vm-'));
  const host = fakeHost(dir);
  const events = [];
  const service = createVmManagerService({platform: 'win32', dataDirectory: dir, ...host, fetchImpl: fakeFetch(Buffer.from('disk-bytes')), emit: event => events.push(event), sleep: async () => {}, pollMs: 0});
  const created = await service.dispatch('create', {provider: 'virtualbox', guest: 'ubuntu-server', name: 'lab1'});
  const job = await finished(service, created.jobId);
  assert.equal(job.status, 'done', job.reason + JSON.stringify(job.steps));
  const [guest] = (await service.dispatch('guests')).guests;
  assert.equal(guest.setupComplete, true);
  assert.deepEqual(guest.baselines, ['mfe-before-first-start', 'mfe-after-setup']);
  assert.match(guest.media.digest, /^sha256:/);
  assert.match(guest.health.summary, /Ubuntu 24\.04\.1 LTS/);
  const key = host.secrets.get(guest.id);
  assert.match(key, /BEGIN PRIVATE KEY/);
  const stored = await fs.readFile(path.join(dir, 'virtual-machines', 'records.json'), 'utf8');
  assert.ok(!stored.includes(key.split('\n')[1]));
  assert.ok(!JSON.stringify(events).includes('PRIVATE KEY'));
  const setup = readFatImage(await fs.readFile(path.join(dir, 'virtual-machines', guest.vmName, 'setup.img')));
  assert.equal(setup.label, 'CIDATA');
  assert.ok(!setup.files.some(file => file.content.includes('PRIVATE KEY')));
  assert.equal((await service.dispatch('revealCredential', {id: guest.id})).kind, 'ssh-key');

  // A second guest gets its own name, folder and forwarded port.
  const second = await service.dispatch('create', {provider: 'virtualbox', guest: 'ubuntu-server', name: 'lab2'});
  await finished(service, second.jobId);
  const guests = (await service.dispatch('guests')).guests;
  assert.notEqual(guests[0].vmName, guests[1].vmName);
  assert.deepEqual(guests.map(g => g.sshPort), [22220, 22221]);
  await assert.rejects(service.dispatch('create', {provider: 'virtualbox', guest: 'ubuntu-server', name: 'LAB1'}), /already uses this name/);

  // Consequential changes take a verified baseline first; removal needs the typed name.
  await service.dispatch('stop', {id: guest.id, hard: true});
  const restored = await service.dispatch('restore', {id: guest.id, name: 'mfe-after-setup'});
  assert.match(restored.detail, /The state before it is kept as "mfe-before-restore-/);
  await assert.rejects(service.dispatch('restore', {id: guest.id, name: 'not listed'}), /not listed/);
  const reconfigured = await service.dispatch('reconfigure', {id: guest.id, cpus: 4, memoryMb: 4096});
  assert.match(reconfigured.detail, /Now 4 processors/);
  assert.ok(host.calls.some(call => call.includes('modifyvm') && call.includes('--cpus') && call.includes('4')));
  assert.equal((await service.dispatch('openInManager', {id: guest.id})).opened, 'Material VirtualBox');
  await assert.rejects(service.dispatch('remove', {id: guest.id, confirmName: 'wrong'}), /Type the guest/);

  // A guest whose ownership tag was changed outside the app is never touched.
  host.vms.get(guest.vmName).extra[OWNER_KEY] = 'someone-else';
  await assert.rejects(service.dispatch('start', {id: guest.id}), /ownership tag/);
  await assert.rejects(service.dispatch('remove', {id: guest.id, confirmName: 'lab1'}), /ownership tag/);
  assert.ok(host.vms.has(guest.vmName));
  host.vms.get(guest.vmName).extra[OWNER_KEY] = guest.id;
  assert.deepEqual(await service.dispatch('remove', {id: guest.id, confirmName: 'lab1'}), {removed: true});
  assert.ok(!host.vms.has(guest.vmName));
  assert.equal(host.secrets.has(guest.id), false);
  await assert.rejects(service.dispatch('start', {id: 'vm-99999999-2222-3333-4444-555555555555'}), /not recorded by this app/);
});

test('offline acquisition and a cancelled administrator prompt stay incomplete and change nothing else', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-vm-'));
  const host = fakeHost(dir);
  const offline = createVmManagerService({platform: 'win32', dataDirectory: dir, ...host, fetchImpl: async () => new Response('', {status: 503}), sleep: async () => {}, pollMs: 0});
  const job = await finished(offline, (await offline.dispatch('create', {provider: 'virtualbox', guest: 'ubuntu-server', name: 'off1'})).jobId);
  assert.equal(job.status, 'incomplete');
  assert.match(job.reason, /offline/);
  assert.equal(host.vms.size, 0);

  const missing = fakeHost(dir, {cancelElevation: true});
  missing.probe.virtualbox = {cli: null};
  const denied = createVmManagerService({platform: 'win32', dataDirectory: await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-vm-')), ...missing, sleep: async () => {}, pollMs: 0});
  const deniedJob = await finished(denied, (await denied.dispatch('create', {provider: 'virtualbox', guest: 'ubuntu-server', name: 'deny1'})).jobId);
  assert.equal(deniedJob.status, 'incomplete');
  assert.match(deniedJob.reason, /Administrator approval was not given/);
});

test('the PowerShell wrapper and the credential vault keep secrets in protected storage only', async () => {
  const encoded = encodePowerShell("@{a=1}", {x: 1});
  assert.match(Buffer.from(encoded, 'base64').toString('utf16le'), /ConvertTo-Json/);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-vault-'));
  const safeStorage = {isEncryptionAvailable: () => true, encryptString: text => Buffer.from([...Buffer.from(text)].map(b => b ^ 0x5a)), decryptString: buffer => Buffer.from([...buffer].map(b => b ^ 0x5a)).toString()};
  const vault = createCredentialVault({directory: dir, safeStorage});
  await vault.save(id, 'Secret!123');
  assert.equal(await vault.read(id), 'Secret!123');
  assert.ok(!(await fs.readFile(path.join(dir, 'guest-credentials.json'), 'utf8')).includes('Secret!123'));
  await vault.remove(id);
  assert.equal(await vault.read(id), null);
  await assert.rejects(createCredentialVault({directory: dir, safeStorage: {isEncryptionAvailable: () => false}}).save(id, 'x'), /protected storage is unavailable/);
});

test('the desktop routes the virtual machine feature and the window mounts its page', async () => {
  const {validateFeatureRequest} = await import('../src/main/validation.js');
  const {VM_ACTIONS} = await import('../src/features/vm-manager/service.js');
  for (const action of VM_ACTIONS) assert.equal(validateFeatureRequest('vm-manager', action, {}).action, action);
  assert.throws(() => validateFeatureRequest('vm-manager', 'guests', {}, {browser: true}));
  const read = file => fs.readFile(new URL('../' + file, import.meta.url), 'utf8');
  const [services, app, page, registry] = await Promise.all([read('src/main/feature-services.js'), read('src/renderer/app.js'), read('src/renderer/features/vm-manager/index.js'), read('src/shared/destructive-actions.js')]);
  assert.match(services, /feature==='vm-manager'.*vmService\(\)\.dispatch/);
  assert.match(app, /mountFeature\('vm-manager','Virtual machines'/);
  for (const action of ['catalog', 'capabilities', 'guests', 'jobs', 'plan', 'create', 'cancel', 'inspect', 'start', 'stop', 'snapshot', 'restore', 'reconfigure', 'remove', 'openInManager', 'revealCredential']) assert.match(page, new RegExp("'" + action + "'"));
  for (const id of ['desktop.vm-restore', 'desktop.vm-remove']) { assert.match(page, new RegExp(id.replace('.', '\\.'))); assert.match(registry, new RegExp(id.replace('.', '\\.'))); }
});
