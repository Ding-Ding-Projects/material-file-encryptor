import fs from 'node:fs/promises';
import {createReadStream, createWriteStream} from 'node:fs';
import path from 'node:path';
import {createHash, generateKeyPairSync, randomBytes, randomUUID} from 'node:crypto';
import {GUESTS, PROVIDERS, GUEST_IDS, PROVIDER_IDS, compatibilityMatrix, hostPrerequisites} from './catalog.js';
import {NETWORKS, buildPlan} from './plan.js';
import {FUNCTIONAL_LEVELS, parseHealth, recoverySteps} from './domain-controller.js';
import {assertNoSecrets, linuxSetupFiles, windowsSetupFiles} from './answer-files.js';
import {buildFatImage, readFatImage} from './fat-image.js';
import {ORGANIZER_COLORS, applyOrganize, normalizeOrganizer} from './organizer.js';
import {PROBE_SCRIPT, INSTALL_CHOCOLATEY_SCRIPT, WINDOWS_IMAGE_NAMES_SCRIPT, digestFor, evaluateHost, installProviderScript} from './prerequisites.js';
import {OWNER_KEY, flatVmdkDescriptor, parseExtraData, parseGuestProperty, parseMachineReadable, parseVirtualBoxSnapshots, parseVmwareSnapshots, reconfigureVmx, validSnapshotName, vdiskmanager, virtualbox, virtualboxCreateSteps, vmware, vmwareRunning, vmwareVmx} from './providers.js';

export const VM_ACTIONS = Object.freeze(['capabilities', 'catalog', 'probe', 'plan', 'create', 'cancel', 'jobs', 'guests', 'inspect', 'start', 'stop', 'reset', 'snapshot', 'snapshots', 'restore', 'reconfigure', 'remove', 'acquire', 'openInManager', 'revealCredential', 'forgetCredential', 'organizer', 'organize']);
const KEYS = {
  capabilities: [], catalog: [], probe: [], jobs: [], guests: [], organizer: [],
  organize: ['op', 'groupId', 'guestId', 'name', 'color', 'pinned', 'direction'],
  plan: ['provider', 'guest', 'name', 'cpus', 'memoryMb', 'diskGb', 'network', 'domainController', 'domain'],
  create: ['provider', 'guest', 'name', 'cpus', 'memoryMb', 'diskGb', 'network', 'domainController', 'domain', 'acquireMissing', 'saveCredential'],
  cancel: ['jobId'], inspect: ['id'], start: ['id'], stop: ['id', 'hard'], reset: ['id'], snapshot: ['id', 'name'], snapshots: ['id'], restore: ['id', 'name'],
  reconfigure: ['id', 'cpus', 'memoryMb'], remove: ['id', 'confirmName'], acquire: ['provider'], openInManager: ['id'], revealCredential: ['id'], forgetCredential: ['id']
};
const TIMEOUT = {cli: 120000, long: 30 * 60 * 1000, install: 3 * 60 * 60 * 1000, linux: 60 * 60 * 1000, poll: 15000};
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
function exact(payload, keys) { if (!plain(payload) || Object.keys(payload).some(key => !keys.includes(key))) throw new Error('Unsupported virtual machine request.'); }
const idOf = value => { if (typeof value !== 'string' || !/^vm-[a-f0-9-]{36}$/.test(value)) throw new Error('Unknown guest.'); return value; };

export class Incomplete extends Error { constructor(message) { super(message); this.name = 'Incomplete'; } }

/** Wraps a static script so it reports one JSON line, optionally into a result file for elevated runs. */
export function encodePowerShell(script, params = {}) {
  const json = Buffer.from(JSON.stringify(params), 'utf8').toString('base64');
  const body = "try{$r=& {" + script.replace('{{PARAMS}}', json) + "};$o=@{ok=$true;result=$r}}catch{$o=@{ok=$false;error=$_.Exception.Message}};$j=$o|ConvertTo-Json -Depth 8 -Compress;$rp=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + json + "'))|ConvertFrom-Json;if($rp.resultFile){[IO.File]::WriteAllText($rp.resultFile,$j)}else{$j}";
  const encoded = Buffer.from(body, 'utf16le').toString('base64');
  if (encoded.length > 30000) throw new Error('The script is too large to run.');
  return encoded;
}

/** An OpenSSH public key line and a PKCS#8 private key for a new Ed25519 pair. */
export function newSshKeyPair(comment) {
  const {publicKey, privateKey} = generateKeyPairSync('ed25519');
  const raw = publicKey.export({format: 'der', type: 'spki'}).subarray(-32);
  const part = buffer => { const length = Buffer.alloc(4); length.writeUInt32BE(buffer.length); return Buffer.concat([length, buffer]); };
  const blob = Buffer.concat([part(Buffer.from('ssh-ed25519')), part(raw)]);
  return {publicKey: `ssh-ed25519 ${blob.toString('base64')} ${comment}`, privateKey: privateKey.export({format: 'pem', type: 'pkcs8'})};
}

/** A Windows-complexity credential: upper, lower, digit and symbol, from the system random source. */
export function newCredential(length = 20) {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!#%+-=?@'];
  const all = sets.join(''), bytes = randomBytes(length * 2);
  const chars = sets.map((set, index) => set[bytes[index] % set.length]);
  for (let i = chars.length; i < length; i++) chars.push(all[bytes[i] % all.length]);
  for (let i = chars.length - 1; i > 0; i--) { const j = bytes[length + i] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}

/**
 * The virtual machine manager. It only acts on guests it created and recorded, and it checks the ownership tag it wrote into the
 * provider's configuration before every change. Credentials live in `vault` (operating-system protected storage) and never appear
 * in records, events, logs or answer files.
 */
export function createVmManagerService({
  platform = process.platform, dataDirectory, runCli, powershell, fetchImpl = fetch, vault, launch = async () => {}, emit = () => {},
  now = () => new Date().toISOString(), sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), pollMs = TIMEOUT.poll
} = {}) {
  if (typeof dataDirectory !== 'string') throw new Error('The virtual machine manager needs a data folder.');
  const root = path.join(path.resolve(dataDirectory), 'virtual-machines');
  const recordsFile = path.join(root, 'records.json'), mediaRoot = path.join(root, 'media');
  const jobs = new Map(), busy = new Set();
  let records = null, probeCache = null, writeTail = Promise.resolve();
  const supported = () => { if (platform !== 'win32') throw new Error('The virtual machine manager needs Windows: VMware Workstation and VirtualBox are managed on a Windows computer.'); };
  const changed = detail => { try { emit({type: 'changed', ...detail}); } catch { /* window gone */ } };

  async function load() {
    if (records) return records;
    await fs.mkdir(root, {recursive: true});
    try { const data = JSON.parse(await fs.readFile(recordsFile, 'utf8')); records = Array.isArray(data.guests) ? data.guests.filter(item => /^vm-[a-f0-9-]{36}$/.test(item?.id)) : []; }
    catch (error) { if (error.code !== 'ENOENT') throw error; records = []; }
    return records;
  }
  function persist() {
    writeTail = writeTail.catch(() => {}).then(async () => {
      const temporary = recordsFile + '.' + randomUUID() + '.tmp';
      await fs.writeFile(temporary, JSON.stringify({schemaVersion: 1, guests: records}, null, 1));
      await fs.rename(temporary, recordsFile);
    });
    return writeTail;
  }
  // Groups, pins and colour codes for the list. Kept in its own file so a damaged organizer never touches the records.
  const organizerFile = path.join(root, 'organizer.json');
  let organizerTail = Promise.resolve();
  async function readOrganizer() {
    await load();
    try { return normalizeOrganizer(JSON.parse(await fs.readFile(organizerFile, 'utf8')), records.map(item => item.id)); }
    catch (error) { if (error.code === 'ENOENT' || error instanceof SyntaxError) return normalizeOrganizer({}, []); throw error; }
  }
  const owned = id => { const rec = records.find(item => item.id === idOf(id)); if (!rec) throw new Error('This guest is not recorded by this app, so it is left untouched.'); return rec; };

  async function ps(script, params, {elevated = false, timeoutMs = TIMEOUT.cli} = {}) {
    const resultFile = elevated ? path.join(root, 'result-' + randomUUID() + '.json') : null;
    const outcome = await powershell(encodePowerShell(script, resultFile ? {...params, resultFile} : params), {elevated, resultFile, timeoutMs});
    let parsed;
    try { parsed = JSON.parse(String(outcome).trim().split(/\r?\n/).filter(Boolean).pop() ?? ''); } catch { throw new Error('A Windows command returned an unreadable result.'); }
    if (!parsed.ok) throw new Error(String(parsed.error ?? 'A Windows command failed.').slice(0, 500));
    return parsed.result;
  }
  async function probe(force = false) {
    supported();
    if (!force && probeCache && Date.now() - probeCache.at < 60000) return probeCache.value;
    const value = await ps(PROBE_SCRIPT, {}, {timeoutMs: 60000});
    probeCache = {at: Date.now(), value};
    return value;
  }
  const cliFor = (probeValue, provider) => provider === 'virtualbox' ? probeValue.virtualbox.cli : probeValue.vmware.cli;
  async function cli(provider, args, options = {}) {
    const p = await probe();
    const file = cliFor(p, provider);
    if (!file) throw new Error(`${PROVIDERS[provider].name} is not installed.`);
    return runCli(file, args, {timeoutMs: TIMEOUT.cli, ...options});
  }

  /** Reads the ownership tag from the provider's own configuration. A guest whose tag does not match is never changed. */
  async function verifyOwner(rec) {
    if (rec.provider === 'virtualbox') {
      const {stdout} = await cli('virtualbox', virtualbox.owner(rec.vmName)).catch(() => ({stdout: ''}));
      if (parseExtraData(stdout) !== rec.id) throw new Error(`"${rec.name}" no longer carries this app's ownership tag in VirtualBox, so it is left untouched.`);
    } else {
      const text = await fs.readFile(rec.vmx, 'utf8').catch(() => '');
      if (!new RegExp(`^guestinfo\\.mfe\\.owner\\s*=\\s*"${rec.id}"`, 'm').test(text)) throw new Error(`"${rec.name}" no longer carries this app's ownership tag in its .vmx file, so it is left untouched.`);
    }
  }
  async function powerState(rec) {
    if (rec.provider === 'virtualbox') {
      const {stdout} = await cli('virtualbox', virtualbox.info(rec.vmName)).catch(() => ({stdout: ''}));
      const info = parseMachineReadable(stdout);
      return info.VMState ? {state: info.VMState === 'running' ? 'running' : info.VMState === 'poweroff' || info.VMState === 'aborted' ? 'stopped' : info.VMState, uuid: info.UUID ?? null} : {state: 'missing'};
    }
    const exists = await fs.access(rec.vmx).then(() => true, () => false);
    if (!exists) return {state: 'missing'};
    const {stdout} = await cli('vmware', vmware.running());
    return {state: vmwareRunning(stdout, rec.vmx) ? 'running' : 'stopped'};
  }
  const target = rec => rec.provider === 'virtualbox' ? rec.vmName : rec.vmx;
  const ops = rec => rec.provider === 'virtualbox' ? virtualbox : vmware;
  async function listSnapshots(rec) {
    const {stdout} = await cli(rec.provider, ops(rec).snapshots(target(rec))).catch(error => { if (/does not have any snapshots|no snapshots/i.test(String(error.stdout ?? '') + String(error.stderr ?? '') + error.message)) return {stdout: ''}; throw error; });
    return rec.provider === 'virtualbox' ? parseVirtualBoxSnapshots(stdout) : parseVmwareSnapshots(stdout);
  }
  /** Takes a snapshot and confirms the provider lists it, which is what makes it a verified baseline. */
  async function baseline(rec, name) {
    if (!validSnapshotName(name)) throw new Error('Use letters, digits, spaces, dots, hyphens or underscores for the snapshot name.');
    await cli(rec.provider, ops(rec).snapshot(target(rec), name), {timeoutMs: TIMEOUT.long});
    if (!(await listSnapshots(rec)).includes(name)) throw new Error(`The snapshot "${name}" was not listed afterwards, so the change was not made.`);
    rec.baselines = [...(rec.baselines ?? []).filter(item => item !== name), name].slice(-20);
    return name;
  }
  async function operate(rec, action, work) {
    if (busy.has(rec.id)) throw new Error(`Another operation is running on "${rec.name}".`);
    busy.add(rec.id);
    rec.lastOperation = {action, at: now(), status: 'running'}; changed({id: rec.id});
    try {
      await verifyOwner(rec);
      const result = await work();
      rec.lastOperation = {action, at: now(), status: 'done', detail: result?.detail ?? null};
      rec.recovery = null;
      return result;
    } catch (error) {
      rec.lastOperation = {action, at: now(), status: error instanceof Incomplete ? 'incomplete' : 'failed', detail: error.message.slice(0, 400)};
      throw error;
    } finally { busy.delete(rec.id); await persist(); changed({id: rec.id}); }
  }
  const stamp = () => now().replace(/[:.]/g, '-').slice(0, 19);
  const view = rec => ({id: rec.id, name: rec.name, vmName: rec.vmName, provider: rec.provider, guest: rec.guest, guestName: GUESTS[rec.guest]?.name, cpus: rec.cpus, memoryMb: rec.memoryMb, diskGb: rec.diskGb, network: rec.network, domain: rec.domain ?? null,
    sshPort: rec.sshPort ?? null, sshUser: rec.family === 'windows' ? null : 'mfe', createdAt: rec.createdAt, state: rec.state ?? 'unknown', health: rec.health ?? null, lastOperation: rec.lastOperation ?? null, baselines: rec.baselines ?? [], media: rec.media ?? null,
    recovery: rec.recovery ?? null, credentialSaved: rec.credentialSaved === true, setupComplete: rec.setupComplete === true, recoverySteps: rec.domain ? recoverySteps(rec.domain) : []});

  /* ---------------------------------------------------------------- acquisition */
  async function acquireProvider(provider, job) {
    let p = await probe(true);
    if (!p.chocolatey.present) {
      job?.step('Installing Chocolatey from its official, signed install script (administrator approval needed)');
      try { await ps(INSTALL_CHOCOLATEY_SCRIPT, {}, {elevated: true, timeoutMs: TIMEOUT.long}); }
      catch (error) { if (error.cancelled) throw new Incomplete('Administrator approval was not given, so Chocolatey was not installed. Nothing else changed.'); throw error; }
      p = await probe(true);
      if (!p.chocolatey.present) throw new Incomplete('Chocolatey did not report a version after installing, so setup stopped here.');
    }
    let verdict = evaluateHost(p, provider);
    if (!verdict.rows.find(row => row.id === provider).verified) {
      job?.step(`Installing ${PROVIDERS[provider].name} with Chocolatey (administrator approval and the publisher's license prompt may appear)`);
      let outcome;
      try { outcome = await ps(installProviderScript(provider), {}, {elevated: true, timeoutMs: TIMEOUT.long}); }
      catch (error) { if (error.cancelled) throw new Incomplete(`Administrator approval was not given, so ${PROVIDERS[provider].name} was not installed. The existing state is unchanged.`); throw error; }
      if (outcome && ![0, 1641, 3010].includes(outcome.exitCode)) throw new Incomplete(`Chocolatey could not install ${PROVIDERS[provider].name} (exit code ${outcome.exitCode}). ${String(outcome.output ?? '').slice(-300)}`);
      p = await probe(true);
      verdict = evaluateHost(p, provider);
    }
    const failing = verdict.rows.filter(row => !row.verified);
    if (failing.length) throw new Incomplete('Setup stopped because a prerequisite is not verified: ' + failing.map(row => row.detail).join('; ') + '.');
    return {probe: p, verdict};
  }

  async function download(url, file, {signal, onProgress, maxBytes = 12 * 1024 ** 3}) {
    const response = await fetchImpl(url, {signal, redirect: 'follow'});
    if (!response.ok || !response.body) throw new Error(`The official source answered ${response.status}.`);
    const final = new URL(response.url || url);
    if (final.protocol !== 'https:') throw new Error('The download left HTTPS, so it was stopped.');
    const partial = file + '.part', out = createWriteStream(partial), hash = createHash('sha256'), total = Number(response.headers.get('content-length')) || null;
    let received = 0, last = 0;
    try {
      for await (const chunk of response.body) {
        signal?.throwIfAborted();
        received += chunk.length;
        if (received > maxBytes) throw new Error('The download is larger than expected, so it was stopped.');
        hash.update(chunk);
        if (!out.write(chunk)) await new Promise(resolve => out.once('drain', resolve));
        if (Date.now() - last > 500) { last = Date.now(); onProgress?.(received, total); }
      }
      await new Promise((resolve, reject) => out.end(error => error ? reject(error) : resolve()));
      await fs.rename(partial, file);
      return {sha256: hash.digest('hex'), bytes: received, finalHost: final.host};
    } catch (error) { out.destroy(); await fs.rm(partial, {force: true}); throw error; }
  }
  async function fileDigest(file, algorithm) {
    const hash = createHash(algorithm);
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest('hex');
  }
  async function acquireMedia(guest, job, signal) {
    const g = GUESTS[guest], media = g.media;
    await fs.mkdir(mediaRoot, {recursive: true});
    if (media.kind === 'cloud-image') {
      job.step(`Reading the official ${media.sums} for ${g.name}`);
      const sumsResponse = await fetchImpl(media.base + media.sums, {signal});
      if (!sumsResponse.ok) throw new Incomplete(`The official checksum list could not be read (${sumsResponse.status}). You may be offline; nothing was changed.`);
      const expected = digestFor(await sumsResponse.text(), media.file, media.algorithm);
      if (!expected) throw new Incomplete(`${media.file} is not listed in the official ${media.sums}.`);
      const file = path.join(mediaRoot, media.file);
      const cached = await fs.access(file).then(() => true, () => false);
      if (!cached || await fileDigest(file, media.algorithm) !== expected) {
        job.step(`Downloading ${media.file} from ${new URL(media.base).host}`);
        await download(media.base + media.file, file, {signal, onProgress: (received, total) => job.report(received, total)});
      }
      const actual = await fileDigest(file, media.algorithm);
      if (actual !== expected) { await fs.rm(file, {force: true}); throw new Incomplete(`The downloaded image did not match the official ${media.algorithm.toUpperCase()}, so it was deleted.`); }
      return {file, source: media.base + media.file, digest: `${media.algorithm}:${actual}`, verifiedAgainst: media.base + media.sums};
    }
    const file = path.join(mediaRoot, guest.startsWith('windows-server') ? 'windows-server-2025-eval.iso' : 'windows-11-enterprise-eval.iso');
    let sha256;
    if (await fs.access(file).then(() => true, () => false)) { job.step('Checking the cached evaluation image'); sha256 = await fileDigest(file, 'sha256'); }
    else {
      job.step(`Downloading the evaluation image from Microsoft (${new URL(media.page).host})`);
      const result = await download(media.url, file, {signal, onProgress: (received, total) => job.report(received, total)});
      if (!/(^|\.)microsoft\.com$/i.test(result.finalHost)) { await fs.rm(file, {force: true}); throw new Incomplete(`The download was redirected to ${result.finalHost}, which is not a Microsoft host, so it was deleted.`); }
      sha256 = result.sha256;
    }
    job.step('Reading the install images from the disc');
    const {images} = await ps(WINDOWS_IMAGE_NAMES_SCRIPT, {iso: file}, {timeoutMs: 300000});
    const chosen = (images ?? []).find(image => media.imageName.test(image.name));
    if (!chosen) throw new Incomplete(`The disc does not contain the expected image. It lists: ${(images ?? []).map(image => image.name).join(', ') || 'nothing'}.`);
    return {file, source: media.page, digest: 'sha256:' + sha256, verifiedAgainst: 'Microsoft publishes no digest for evaluation media; the image name was read from install.wim and the bytes are pinned by their own SHA-256.', imageName: chosen.name};
  }

  /* ---------------------------------------------------------------- creation */
  function newJob(kind, recordId) {
    const controller = new AbortController();
    const job = {id: 'job-' + randomUUID(), kind, recordId, status: 'running', steps: [], startedAt: now(), finishedAt: null, progress: null, result: null, reason: null, controller,
      step(text) { this.steps.push({at: now(), text}); this.progress = null; changed({jobId: this.id}); },
      report(received, total) { this.progress = {received, total}; changed({jobId: this.id}); }};
    jobs.set(job.id, job);
    return job;
  }
  const jobView = job => ({id: job.id, kind: job.kind, recordId: job.recordId, status: job.status, steps: job.steps, startedAt: job.startedAt, finishedAt: job.finishedAt, progress: job.progress, result: job.result, reason: job.reason});

  async function waitFor(check, {timeoutMs, signal, what}) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      signal.throwIfAborted();
      const value = await check();
      if (value) return value;
      await sleep(pollMs);
    }
    throw new Incomplete(`Timed out waiting for ${what}. The guest is kept as it is for recovery.`);
  }

  async function provisionWindows(rec, plan, files, job, signal) {
    const vmTarget = target(rec), o = ops(rec);
    const read = async name => { const {stdout} = await cli(rec.provider, o.readChannel(vmTarget, name)).catch(() => ({stdout: ''})); return rec.provider === 'virtualbox' ? parseGuestProperty(stdout) : String(stdout).trim() || null; };
    const secret = await vault.read(rec.id);
    let delivered = 0;
    job.step('Windows is installing unattended. This usually takes 20 to 60 minutes.');
    const health = await waitFor(async () => {
      const state = await read('state');
      if (state === 'failed') { const detail = await read('result'); throw new Error('Guest setup failed: ' + (JSON.parse(detail ?? '{}').error ?? 'no detail')); }
      if (['waiting-for-credential', 'promoting'].includes(state) && (await read('secret-received')) !== '1') {
        await cli(rec.provider, o.setChannel(vmTarget, 'secret', secret)); // transient: VirtualBox drops it at power off, VMware keeps it in memory only
        delivered++;
        if (delivered === 1) job.step('Delivered the setup credential through the hypervisor channel.');
      }
      if ((await read('secret-received')) === '1') { await cli(rec.provider, o.clearChannel(vmTarget, 'secret')); await cli(rec.provider, o.clearChannel(vmTarget, 'secret-received')); }
      if (state === 'promoting' && !job.steps.some(s => s.text.startsWith('Installing Active Directory'))) job.step('Installing Active Directory Domain Services and DNS, then promoting the server.');
      if (state === 'health') return read('result');
      return null;
    }, {timeoutMs: TIMEOUT.install, signal, what: 'Windows setup to finish'});
    await cli(rec.provider, o.clearChannel(vmTarget, 'secret')).catch(() => {});
    const verdict = parseHealth(health, plan.domain);
    if (!verdict.healthy) throw new Incomplete(verdict.reason);
    return verdict;
  }
  async function provisionLinux(rec, files, job, signal) {
    job.step('The cloud image is starting and installing its packages from the official archive.');
    const line = await waitFor(async () => {
      const text = await fs.readFile(files.serialLog, 'utf8').catch(() => '');
      return /^MFE-RESULT (\{.*\})\s*$/m.exec(text)?.[1] ?? null;
    }, {timeoutMs: TIMEOUT.linux, signal, what: 'the guest to report that setup finished'});
    const report = JSON.parse(line);
    return {healthy: report.phase === 'done', summary: `${report.hostname} is running ${report.os}.`, report};
  }

  async function create(payload) {
    supported();
    exact(payload, KEYS.create);
    await load();
    const p = await probe(true);
    const id = 'vm-' + randomUUID();
    const plan = buildPlan(payload, {records, id, baseFolder: root, hostMemoryMb: p.memoryMb, freeDiskGb: p.freeDiskGb});
    const rec = {id, name: plan.name, vmName: plan.vmName, provider: plan.provider, guest: plan.guest, family: plan.family, folder: plan.folder, cpus: plan.cpus, memoryMb: plan.memoryMb, diskGb: plan.diskGb, network: plan.network, domain: plan.domain, sshPort: plan.sshPort,
      createdAt: now(), state: 'creating', setupComplete: false, baselines: [], recovery: 'Creation is in progress.', credentialSaved: false};
    records.push(rec); await persist();
    const job = newJob('create', id);
    void (async () => {
      const signal = job.controller.signal;
      busy.add(id);
      try {
        job.step('Checking host prerequisites');
        let host = p;
        const verdict = evaluateHost(p, plan.provider);
        if (!verdict.ready) {
          if (payload.acquireMissing === false) throw new Incomplete('A prerequisite is missing and automatic acquisition was switched off: ' + verdict.rows.filter(r => !r.verified).map(r => r.detail).join('; '));
          host = (await acquireProvider(plan.provider, job)).probe;
        }
        if (plan.network === 'host-only' && plan.provider === 'virtualbox' && !host.virtualbox.hostOnlyAdapter) throw new Incomplete('VirtualBox has no host-only network adapter. Create one in VirtualBox, or choose NAT.');
        signal.throwIfAborted();
        const media = await acquireMedia(plan.guest, job, signal);
        rec.media = {source: media.source, digest: media.digest, verifiedAgainst: media.verifiedAgainst, imageName: media.imageName ?? null};
        await fs.mkdir(plan.folder, {recursive: true});
        const files = {baseFolder: root, folder: plan.folder, media: media.file, serialLog: path.join(plan.folder, 'serial.log'), hostOnlyAdapter: host.virtualbox?.hostOnlyAdapter,
          systemDisk: path.join(plan.folder, plan.vmName + (plan.provider === 'virtualbox' ? '.vdi' : '.vmdk')), setupDisk: path.join(plan.folder, 'setup.img'), setupDiskVdi: path.join(plan.folder, 'setup.vdi'), setupDiskVmdk: path.join(plan.folder, 'setup.vmdk'), toolsIso: host.vmware?.toolsIso};
        job.step('Writing the setup disk (it holds no password or key)');
        let secrets = [];
        let setupFiles;
        if (plan.family === 'windows') {
          const credential = newCredential();
          await vault.save(id, credential); rec.credentialSaved = true; secrets = [credential];
          setupFiles = windowsSetupFiles({plan, imageName: media.imageName});
        } else {
          const pair = newSshKeyPair(plan.vmName);
          await vault.save(id, pair.privateKey); rec.credentialSaved = true; secrets = [pair.privateKey];
          setupFiles = linuxSetupFiles({plan, publicKey: pair.publicKey});
        }
        assertNoSecrets(setupFiles, secrets);
        const image = buildFatImage(setupFiles, {label: plan.family === 'windows' ? 'MFESETUP' : 'CIDATA'});
        const readBack = readFatImage(image);
        if (readBack.files.length !== setupFiles.length || readBack.files.some((file, index) => file.name !== setupFiles[index].name || file.content !== setupFiles[index].content)) throw new Error('The setup disk did not read back correctly.');
        await fs.writeFile(files.setupDisk, image, {flag: 'wx'});
        signal.throwIfAborted();
        job.step(`Creating the guest in ${PROVIDERS[plan.provider].name}`);
        rec.recovery = `If creation stops, remove "${plan.name}" from this manager to delete its partly created files.`;
        if (plan.provider === 'virtualbox') {
          for (const args of virtualboxCreateSteps(plan, files)) { signal.throwIfAborted(); await cli('virtualbox', args, {timeoutMs: TIMEOUT.long}); }
          rec.baselines = ['mfe-before-first-start'];
        } else {
          const vdm = host.vmware.vdiskmanager;
          if (plan.family === 'windows') await runCli(vdm, vdiskmanager.create(files.systemDisk, plan.diskGb), {timeoutMs: TIMEOUT.long});
          else {
            let source = media.file;
            if (path.extname(source) === '.raw') { source = path.join(plan.folder, 'image-flat.vmdk'); await fs.writeFile(source, flatVmdkDescriptor(media.file, (await fs.stat(media.file)).size)); }
            await runCli(vdm, vdiskmanager.convert(source, files.systemDisk), {timeoutMs: TIMEOUT.long});
            await runCli(vdm, vdiskmanager.expand(files.systemDisk, plan.diskGb), {timeoutMs: TIMEOUT.long});
            await fs.writeFile(files.setupDiskVmdk, flatVmdkDescriptor('setup.img', image.length));
          }
          rec.vmx = path.join(plan.folder, plan.vmName + '.vmx');
          await fs.writeFile(rec.vmx, vmwareVmx(plan, files), {flag: 'wx'});
          await baseline(rec, 'mfe-before-first-start');
        }
        await persist();
        job.step('Starting the guest');
        await cli(rec.provider, ops(rec).start(target(rec)), {timeoutMs: TIMEOUT.long});
        rec.state = 'running';
        const verdictResult = plan.family === 'windows' ? await provisionWindows(rec, plan, files, job, signal) : await provisionLinux(rec, files, job, signal);
        rec.health = {at: now(), healthy: verdictResult.healthy, summary: verdictResult.summary ?? verdictResult.reason};
        job.step('Taking the "mfe-after-setup" snapshot as a verified baseline');
        await baseline(rec, 'mfe-after-setup');
        rec.setupComplete = true; rec.recovery = null;
        rec.lastOperation = {action: 'create', at: now(), status: 'done', detail: rec.health.summary};
        job.status = 'done';
        job.result = {summary: rec.health.summary, domain: plan.domain, recoverySteps: plan.domain ? recoverySteps(plan.domain) : [], credential: plan.family === 'windows' ? 'Use "Show credential" on the guest card. It is shown only to you, on this computer.' : `Connect with: ssh -p ${plan.sshPort ?? 22} mfe@127.0.0.1 using the key from "Show credential".`};
        if (payload.saveCredential === false) job.result.credential += ' The saved copy is deleted after you view it.';
        rec.forgetAfterReveal = payload.saveCredential === false;
      } catch (error) {
        const cancelled = signal.aborted;
        job.status = cancelled || error instanceof Incomplete ? 'incomplete' : 'failed';
        job.reason = cancelled ? 'Cancelled. The partly created guest is kept so you can remove it here; nothing else was changed.' : error.message.slice(0, 600);
        rec.lastOperation = {action: 'create', at: now(), status: job.status, detail: job.reason};
        rec.recovery = rec.recovery ?? 'Remove this guest from the manager to delete its partly created files, then create it again.';
      } finally {
        job.finishedAt = now(); busy.delete(id);
        try { rec.state = (await powerState(rec)).state; } catch { /* keep the last known state */ }
        await persist(); changed({jobId: job.id, id});
      }
    })();
    return {jobId: job.id, guest: view(rec), plan: {...plan}};
  }

  /* ---------------------------------------------------------------- dispatch */
  const handlers = {
    async capabilities(payload) {
      exact(payload, KEYS.capabilities);
      if (platform !== 'win32') return {supported: false, reason: 'The virtual machine manager needs Windows: VMware Workstation and VirtualBox are managed on a Windows computer.'};
      const p = await probe(true);
      return {supported: true, elevated: p.elevated, hyperV: p.hyperV, memoryMb: p.memoryMb, freeDiskGb: p.freeDiskGb, providers: Object.fromEntries(PROVIDER_IDS.map(id => [id, evaluateHost(p, id)]))};
    },
    async catalog(payload) {
      exact(payload, KEYS.catalog);
      return {providers: PROVIDER_IDS.map(id => ({id, name: PROVIDERS[id].name, en: PROVIDERS[id].en, yue: PROVIDERS[id].yue})), guests: GUEST_IDS.map(id => ({id, name: GUESTS[id].name, nameYue: GUESTS[id].nameYue, family: GUESTS[id].family, edition: GUESTS[id].edition, domainController: GUESTS[id].domainController, defaults: GUESTS[id].defaults, minimum: GUESTS[id].minimum, source: GUESTS[id].media.kind === 'iso' ? GUESTS[id].media.page : GUESTS[id].media.base + GUESTS[id].media.file})),
        matrix: compatibilityMatrix(), networks: Object.entries(NETWORKS).map(([id, n]) => ({id, ...n})), functionalLevels: Object.entries(FUNCTIONAL_LEVELS).map(([id, name]) => ({id, name}))};
    },
    async probe(payload) { exact(payload, KEYS.probe); return probe(true); },
    async plan(payload) {
      exact(payload, KEYS.plan); await load();
      const p = platform === 'win32' ? await probe() : {};
      const plan = buildPlan(payload, {records, id: 'vm-00000000-0000-0000-0000-000000000000', baseFolder: root, hostMemoryMb: p.memoryMb ?? Infinity, freeDiskGb: p.freeDiskGb ?? Infinity});
      return {plan: {...plan, vmName: plan.vmName.replace(/-0{8}$/, '-…')}, prerequisites: hostPrerequisites(plan.provider, plan.guest), host: platform === 'win32' ? evaluateHost(p, plan.provider) : null, source: GUESTS[plan.guest].media};
    },
    create,
    async cancel(payload) { exact(payload, KEYS.cancel); const job = jobs.get(payload.jobId); if (!job) throw new Error('Unknown job.'); if (job.status === 'running') job.controller.abort(); return jobView(job); },
    async jobs(payload) { exact(payload, KEYS.jobs); return {jobs: [...jobs.values()].map(jobView)}; },
    async guests(payload) { exact(payload, KEYS.guests); await load(); return {guests: records.map(view)}; },
    async inspect(payload) {
      exact(payload, KEYS.inspect); supported(); await load(); const rec = owned(payload.id);
      const state = await powerState(rec); rec.state = state.state;
      const snapshots = state.state === 'missing' ? [] : await listSnapshots(rec).catch(() => null);
      await persist();
      return {...view(rec), snapshots};
    },
    async start(payload) { exact(payload, KEYS.start); supported(); await load(); const rec = owned(payload.id); return operate(rec, 'start', async () => { await cli(rec.provider, ops(rec).start(target(rec)), {timeoutMs: TIMEOUT.long}); rec.state = 'running'; return {detail: 'Started.'}; }); },
    async stop(payload) {
      exact(payload, KEYS.stop); supported(); await load(); const rec = owned(payload.id);
      return operate(rec, payload.hard ? 'power off' : 'shut down', async () => {
        await cli(rec.provider, ops(rec).stop(target(rec), payload.hard === true), {timeoutMs: TIMEOUT.long});
        rec.state = payload.hard ? 'stopped' : 'stopping';
        return {detail: payload.hard ? 'Powered off.' : 'Shutdown requested.'};
      });
    },
    async reset(payload) {
      exact(payload, KEYS.reset); supported(); await load(); const rec = owned(payload.id);
      return operate(rec, 'reset', async () => { const name = await baseline(rec, 'mfe-before-reset-' + stamp()); await cli(rec.provider, ops(rec).reset(target(rec))); return {detail: `Reset after baseline "${name}".`}; });
    },
    async snapshot(payload) { exact(payload, KEYS.snapshot); supported(); await load(); const rec = owned(payload.id); return operate(rec, 'snapshot', async () => ({detail: `Snapshot "${await baseline(rec, payload.name)}" taken and listed.`})); },
    async snapshots(payload) { exact(payload, KEYS.snapshots); supported(); await load(); const rec = owned(payload.id); await verifyOwner(rec); return {snapshots: await listSnapshots(rec)}; },
    async restore(payload) {
      exact(payload, KEYS.restore); supported(); await load(); const rec = owned(payload.id);
      if (!validSnapshotName(payload.name)) throw new Error('Choose a snapshot from the list.');
      return operate(rec, 'restore', async () => {
        if (!(await listSnapshots(rec)).includes(payload.name)) throw new Error('That snapshot is not listed for this guest.');
        if ((await powerState(rec)).state === 'running') throw new Error('Stop the guest before restoring a snapshot.');
        const before = await baseline(rec, 'mfe-before-restore-' + stamp());
        await cli(rec.provider, ops(rec).restore(target(rec), payload.name), {timeoutMs: TIMEOUT.long});
        return {detail: `Restored "${payload.name}". The state before it is kept as "${before}".`};
      });
    },
    async reconfigure(payload) {
      exact(payload, KEYS.reconfigure); supported(); await load(); const rec = owned(payload.id);
      const p = await probe();
      const check = buildPlan({provider: rec.provider, guest: rec.guest, name: 'Check', cpus: payload.cpus, memoryMb: payload.memoryMb, diskGb: rec.diskGb, network: rec.network}, {records: [], id: rec.id, baseFolder: root, hostMemoryMb: p.memoryMb});
      return operate(rec, 'reconfigure', async () => {
        if ((await powerState(rec)).state === 'running') throw new Error('Stop the guest before changing its processors or memory.');
        const before = await baseline(rec, 'mfe-before-reconfigure-' + stamp());
        if (rec.provider === 'virtualbox') await cli('virtualbox', virtualbox.reconfigure(rec.vmName, check));
        else { const text = await fs.readFile(rec.vmx, 'utf8'); await fs.writeFile(rec.vmx + '.tmp', reconfigureVmx(text, check)); await fs.rename(rec.vmx + '.tmp', rec.vmx); }
        rec.cpus = check.cpus; rec.memoryMb = check.memoryMb;
        return {detail: `Now ${check.cpus} processors and ${check.memoryMb} MB. The previous setup is kept as "${before}".`};
      });
    },
    async remove(payload) {
      exact(payload, KEYS.remove); supported(); await load(); const rec = owned(payload.id);
      if (payload.confirmName !== rec.name) throw new Error('Type the guest’s name to remove it.');
      await operate(rec, 'remove', async () => {
        const state = await powerState(rec);
        if (state.state === 'running') await cli(rec.provider, ops(rec).stop(target(rec), true), {timeoutMs: TIMEOUT.long});
        if (state.state !== 'missing') await cli(rec.provider, ops(rec).remove(target(rec)), {timeoutMs: TIMEOUT.long});
        return {detail: 'Removed.'};
      }).catch(async error => {
        // A guest the provider no longer knows can still be cleaned up from the record, but only its own folder is deleted.
        if (!/ownership tag/.test(error.message) || (await powerState(rec)).state !== 'missing') throw error;
      });
      if (rec.folder && path.resolve(rec.folder).startsWith(root + path.sep)) await fs.rm(rec.folder, {recursive: true, force: true});
      await vault.remove(rec.id).catch(() => {});
      records.splice(records.indexOf(rec), 1); await persist(); changed({id: rec.id});
      return {removed: true};
    },
    async acquire(payload) {
      exact(payload, KEYS.acquire); supported(); if (!PROVIDERS[payload.provider]) throw new Error('Unknown provider.');
      const job = newJob('acquire', null);
      void acquireProvider(payload.provider, job).then(({verdict}) => { job.status = 'done'; job.result = {rows: verdict.rows}; }, error => { job.status = error instanceof Incomplete ? 'incomplete' : 'failed'; job.reason = error.message; }).finally(() => { job.finishedAt = now(); changed({jobId: job.id}); });
      return jobView(job);
    },
    /** Opens the guest in Material VirtualBox when it is installed, otherwise in the provider's own manager. */
    async openInManager(payload) {
      exact(payload, KEYS.openInManager); supported(); await load(); const rec = owned(payload.id); await verifyOwner(rec);
      const p = await probe(true);
      if (rec.provider === 'virtualbox') {
        const window = p.virtualbox.vmWindow, manager = p.virtualbox.manager;
        if (window) { await launch(window, ['--startvm', rec.vmName, '--separate']); return {opened: p.virtualbox.materialVirtualBox ? 'Material VirtualBox' : 'VirtualBox', how: 'console window'}; }
        if (manager) { await launch(manager, []); return {opened: p.virtualbox.materialVirtualBox ? 'Material VirtualBox' : 'VirtualBox', how: 'manager'}; }
        throw new Error('VirtualBox has no manager window installed.');
      }
      if (!p.vmware.manager) throw new Error('The VMware Workstation window program was not found.');
      await launch(p.vmware.manager, [rec.vmx]);
      return {opened: 'VMware Workstation', how: 'window'};
    },
    async revealCredential(payload) {
      exact(payload, KEYS.revealCredential); await load(); const rec = owned(payload.id);
      const value = await vault.read(rec.id);
      if (!value) throw new Error('No saved credential exists for this guest.');
      if (rec.forgetAfterReveal) { await vault.remove(rec.id); rec.credentialSaved = false; rec.forgetAfterReveal = false; await persist(); }
      return rec.family === 'windows' ? {kind: 'password', user: rec.domain ? `${rec.domain.netbios}\\Administrator` : 'Administrator', value} : {kind: 'ssh-key', user: 'mfe', value, port: rec.sshPort};
    },
    async organizer(payload) { exact(payload, KEYS.organizer); return {organizer: await readOrganizer(), colors: ORGANIZER_COLORS}; },
    async organize(payload) {
      exact(payload, KEYS.organize);
      // Serialised with the write queue so two quick changes never lose one another.
      const run = organizerTail.catch(() => {}).then(async () => {
        const current = await readOrganizer();
        const {organizer, groupId} = applyOrganize(current, payload, {knownGuestIds: records.map(item => item.id), newId: () => 'group-' + randomBytes(8).toString('hex')});
        const temporary = organizerFile + '.' + randomUUID() + '.tmp';
        await fs.writeFile(temporary, JSON.stringify(organizer, null, 1));
        await fs.rename(temporary, organizerFile);
        return {organizer, groupId: groupId ?? null};
      });
      organizerTail = run.then(() => {}, () => {});
      const result = await run;
      changed({organizer: true});
      return {...result, colors: ORGANIZER_COLORS};
    },
    async forgetCredential(payload) { exact(payload, KEYS.forgetCredential); await load(); const rec = owned(payload.id); await vault.remove(rec.id); rec.credentialSaved = false; await persist(); changed({id: rec.id}); return {forgotten: true}; }
  };

  return {
    async dispatch(action, payload = {}) {
      if (!VM_ACTIONS.includes(action)) throw new Error('Unsupported virtual machine request.');
      return handlers[action](payload);
    },
    get pending() { return [...jobs.values()].filter(job => job.status === 'running').length; },
    cancelAll() { for (const job of jobs.values()) job.controller.abort(); },
    ownerKey: OWNER_KEY
  };
}
