import {GUESTS, PROVIDERS, combinationGap} from './catalog.js';
import {validateDomain} from './domain-controller.js';

export const NETWORKS = Object.freeze({
  nat: {en: 'NAT: the guest reaches the internet through this computer and is not reachable from your network', yue: 'NAT：客體經呢部電腦上網，你嘅網絡連唔到佢'},
  'host-only': {en: 'Host-only: the guest can talk to this computer only, with no internet', yue: '只限主機：客體只可以同呢部電腦通訊，冇互聯網'}
});
const LIMITS = Object.freeze({cpus: [1, 32], memoryMb: [512, 131072], diskGb: [8, 2048], maxGuests: 32});
const NAME = /^[A-Za-z][A-Za-z0-9-]{0,22}[A-Za-z0-9]$/;

/** A short, filesystem and hypervisor safe slug. */
export const slug = name => name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 24);

/**
 * Validates a create request and returns the reviewed plan. Names, folders and forwarded ports must not collide with any recorded
 * guest, so several guests can run side by side. Nothing secret is part of a plan.
 */
export function buildPlan(input, {records = [], id, baseFolder, usedPorts = new Set(), hostMemoryMb = Infinity, freeDiskGb = Infinity}) {
  const fail = (field, message) => { throw Object.assign(new Error(message), {field}); };
  if (!input || typeof input !== 'object') fail('plan', 'Choose a provider and a guest.');
  const provider = PROVIDERS[input.provider] ? input.provider : fail('provider', 'Choose VMware Workstation or VirtualBox.');
  const guest = GUESTS[input.guest] ? input.guest : fail('guest', 'Choose a guest from the list.');
  const gap = combinationGap(provider, guest);
  if (gap) fail('guest', gap);
  const g = GUESTS[guest];
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!NAME.test(name)) fail('name', 'Use 2 to 24 letters, digits or hyphens, starting with a letter.');
  if (records.length >= LIMITS.maxGuests) fail('name', `At most ${LIMITS.maxGuests} guests can be recorded.`);
  if (records.some(r => r.name.toLowerCase() === name.toLowerCase())) fail('name', 'Another recorded guest already uses this name.');
  const number = (field, value, [min, max], minimum) => {
    if (!Number.isSafeInteger(value) || value < min || value > max) fail(field, `Choose a whole number between ${min} and ${max}.`);
    if (minimum && value < minimum) fail(field, `This guest needs at least ${minimum}.`);
    return value;
  };
  const cpus = number('cpus', input.cpus ?? g.defaults.cpus, LIMITS.cpus, g.minimum.cpus);
  const memoryMb = number('memoryMb', input.memoryMb ?? g.defaults.memoryMb, LIMITS.memoryMb, g.minimum.memoryMb);
  const diskGb = number('diskGb', input.diskGb ?? g.defaults.diskGb, LIMITS.diskGb, g.minimum.diskGb);
  if (memoryMb > hostMemoryMb - 2048) fail('memoryMb', 'Leave at least 2 GB of memory for this computer.');
  if (diskGb > freeDiskGb) fail('diskGb', 'There is not enough free space for this disk.');
  const network = Object.hasOwn(NETWORKS, input.network ?? 'nat') ? input.network ?? 'nat' : fail('network', 'Choose NAT or host-only networking.');
  let domain = null;
  if (input.domainController) {
    if (!g.domainController) fail('domainController', 'Only Windows Server guests can become a domain controller.');
    domain = validateDomain(input.domain ?? {});
  }
  const vmName = `mfe-${slug(name)}-${id.slice(0, 8)}`;
  const folder = `${baseFolder.replace(/[\\/]+$/, '')}${baseFolder.includes('\\') ? '\\' : '/'}${vmName}`;
  if (records.some(r => r.vmName === vmName || r.folder?.toLowerCase() === folder.toLowerCase())) fail('name', 'A recorded guest already owns this folder.');
  let sshPort = null;
  if (g.family !== 'windows' && provider === 'virtualbox' && network === 'nat') {
    const taken = new Set([...usedPorts, ...records.map(r => r.sshPort).filter(Boolean)]);
    for (let port = 22220; port < 22420; port++) if (!taken.has(port)) { sshPort = port; break; }
    if (!sshPort) fail('network', 'No free local port is left for the guest’s SSH forward.');
  }
  return Object.freeze({id, provider, guest, name, vmName, folder, cpus, memoryMb, diskGb, network, domain, sshPort, firmware: g.firmware, tpm: g.tpm === true, osType: g.osType[provider], family: g.family, edition: g.edition});
}
