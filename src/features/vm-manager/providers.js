/**
 * Command and configuration builders for both providers. They return argument arrays (never shell text), so a guest name or
 * path can never be read as part of a command. The service runs them with execFile.
 */
export const OWNER_KEY = 'MaterialFileEncryptor/Owner';
const SNAPSHOT = /^[A-Za-z0-9 ._-]{1,64}$/;
export const validSnapshotName = name => typeof name === 'string' && SNAPSHOT.test(name) && name.trim() === name;
const mb = gb => gb * 1024;

/** VirtualBox steps to create a guest from a plan and its prepared files. */
export function virtualboxCreateSteps(plan, files) {
  const vm = plan.vmName, steps = [];
  const v = (...args) => steps.push(args);
  v('createvm', '--name', vm, '--ostype', plan.osType, '--basefolder', files.baseFolder, '--register');
  v('setextradata', vm, OWNER_KEY, plan.id);
  v('modifyvm', vm, '--cpus', String(plan.cpus), '--memory', String(plan.memoryMb), '--vram', '128', '--graphicscontroller', 'vmsvga', '--firmware', plan.firmware, '--rtc-use-utc', 'on',
    '--nic1', plan.network === 'nat' ? 'nat' : 'hostonly', ...(plan.network === 'host-only' ? ['--host-only-adapter1', files.hostOnlyAdapter] : []),
    '--uart1', '0x3F8', '4', '--uart-mode1', 'file', files.serialLog, '--clipboard-mode', 'disabled', '--drag-and-drop', 'disabled', '--audio-enabled', 'off');
  if (plan.tpm) v('modifyvm', vm, '--tpm-type', '2.0');
  if (plan.firmware === 'efi' && plan.tpm) { v('modifynvram', vm, 'inituefivarstore'); v('modifynvram', vm, 'enrollmssignatures'); v('modifynvram', vm, 'enrollorclpk'); }
  v('storagectl', vm, '--name', 'SATA', '--add', 'sata', '--controller', 'IntelAhci', '--portcount', '4');
  if (plan.family === 'windows') {
    v('createmedium', 'disk', '--filename', files.systemDisk, '--size', String(mb(plan.diskGb)), '--format', 'VDI');
    v('storageattach', vm, '--storagectl', 'SATA', '--port', '0', '--device', '0', '--type', 'hdd', '--medium', files.systemDisk);
    v('storageattach', vm, '--storagectl', 'SATA', '--port', '1', '--device', '0', '--type', 'dvddrive', '--medium', files.media);
    v('storageattach', vm, '--storagectl', 'SATA', '--port', '2', '--device', '0', '--type', 'dvddrive', '--medium', 'additions');
    v('storagectl', vm, '--name', 'Floppy', '--add', 'floppy');
    v('storageattach', vm, '--storagectl', 'Floppy', '--port', '0', '--device', '0', '--type', 'fdd', '--medium', files.setupDisk);
  } else {
    if (plan.family === 'debian') v('convertfromraw', files.media, files.systemDisk, '--format', 'VDI');
    else v('clonemedium', 'disk', files.media, files.systemDisk, '--format', 'VDI');
    v('modifymedium', 'disk', files.systemDisk, '--resize', String(mb(plan.diskGb)));
    v('convertfromraw', files.setupDisk, files.setupDiskVdi, '--format', 'VDI');
    v('storageattach', vm, '--storagectl', 'SATA', '--port', '0', '--device', '0', '--type', 'hdd', '--medium', files.systemDisk);
    v('storageattach', vm, '--storagectl', 'SATA', '--port', '1', '--device', '0', '--type', 'hdd', '--medium', files.setupDiskVdi);
    if (plan.sshPort) v('modifyvm', vm, '--nat-pf1', `ssh,tcp,127.0.0.1,${plan.sshPort},,22`);
  }
  v('snapshot', vm, 'take', 'mfe-before-first-start', '--description', 'Baseline taken by Material File Encryptor before the first start.');
  return steps;
}

export const virtualbox = {
  info: vm => ['showvminfo', vm, '--machinereadable'],
  owner: vm => ['getextradata', vm, OWNER_KEY],
  start: vm => ['startvm', vm, '--type', 'headless'],
  stop: (vm, hard) => ['controlvm', vm, hard ? 'poweroff' : 'acpipowerbutton'],
  reset: vm => ['controlvm', vm, 'reset'],
  snapshot: (vm, name) => ['snapshot', vm, 'take', name, '--description', 'Taken by Material File Encryptor.'],
  restore: (vm, name) => ['snapshot', vm, 'restore', name],
  snapshots: vm => ['snapshot', vm, 'list', '--machinereadable'],
  reconfigure: (vm, {cpus, memoryMb}) => ['modifyvm', vm, '--cpus', String(cpus), '--memory', String(memoryMb)],
  remove: vm => ['unregistervm', vm, '--delete'],
  setChannel: (vm, name, value) => ['guestproperty', 'set', vm, '/MFE/' + name, value, '--flags', 'TRANSIENT,RDONLYGUEST'],
  readChannel: (vm, name) => ['guestproperty', 'get', vm, '/MFE/' + name],
  clearChannel: (vm, name) => ['guestproperty', 'unset', vm, '/MFE/' + name],
  version: () => ['--version'],
  list: () => ['list', 'vms']
};

/** Parses `showvminfo --machinereadable`. */
export function parseMachineReadable(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) { const match = /^"?([^"=]+)"?="?(.*?)"?$/.exec(line.trim()); if (match) out[match[1]] = match[2]; }
  return out;
}
export const parseGuestProperty = text => /^Value: (.*)$/m.exec(String(text))?.[1] ?? null;
export const parseExtraData = text => /^Value: (.*)$/m.exec(String(text))?.[1]?.trim() ?? null;
export function parseVirtualBoxSnapshots(text) {
  const info = parseMachineReadable(text);
  return Object.entries(info).filter(([key]) => /^SnapshotName(-\d+)*$/.test(key)).map(([, name]) => name);
}

const vmxValue = value => '"' + String(value).replace(/["|]/g, '') + '"';

/** The .vmx configuration for a VMware Workstation guest. Clipboard, drag and drop and shared folders stay off. */
export function vmwareVmx(plan, files) {
  const lines = {
    '.encoding': 'UTF-8', 'config.version': '8', 'virtualHW.version': '21', displayName: plan.vmName, guestOS: plan.osType,
    numvcpus: plan.cpus, memsize: plan.memoryMb, firmware: plan.firmware === 'efi' ? 'efi' : 'bios', 'uuid.action': 'create',
    'guestinfo.mfe.owner': plan.id, 'tools.syncTime': 'TRUE',
    'isolation.tools.copy.disable': 'TRUE', 'isolation.tools.paste.disable': 'TRUE', 'isolation.tools.dnd.disable': 'TRUE', 'isolation.tools.hgfs.disable': 'TRUE',
    'ethernet0.present': 'TRUE', 'ethernet0.virtualDev': plan.family === 'windows' ? 'e1000e' : 'vmxnet3', 'ethernet0.connectionType': plan.network === 'nat' ? 'nat' : 'hostonly', 'ethernet0.addressType': 'generated',
    'nvme0.present': 'TRUE', 'nvme0:0.present': 'TRUE', 'nvme0:0.fileName': files.systemDisk,
    'sata0.present': 'TRUE',
    'serial0.present': 'TRUE', 'serial0.fileType': 'file', 'serial0.fileName': files.serialLog,
    'usb.present': 'FALSE', 'sound.present': 'FALSE', 'svga.graphicsMemoryKB': 262144
  };
  if (plan.family === 'windows') Object.assign(lines, {
    'sata0:1.present': 'TRUE', 'sata0:1.deviceType': 'cdrom-image', 'sata0:1.fileName': files.media,
    'sata0:2.present': 'TRUE', 'sata0:2.deviceType': 'cdrom-image', 'sata0:2.fileName': files.toolsIso,
    'floppy0.present': 'TRUE', 'floppy0.fileType': 'file', 'floppy0.fileName': files.setupDisk
  });
  else Object.assign(lines, {'sata0:1.present': 'TRUE', 'sata0:1.fileName': files.setupDiskVmdk, 'floppy0.present': 'FALSE'});
  return Object.entries(lines).map(([key, value]) => `${key} = ${vmxValue(value)}`).join('\r\n') + '\r\n';
}

/** Changes cpu and memory in an existing .vmx while keeping every other line. */
export function reconfigureVmx(text, {cpus, memoryMb}) {
  const set = (source, key, value) => new RegExp(`^${key.replace('.', '\\.')}\\s*=.*$`, 'm').test(source) ? source.replace(new RegExp(`^${key.replace('.', '\\.')}\\s*=.*$`, 'm'), `${key} = "${value}"`) : source.trimEnd() + `\r\n${key} = "${value}"\r\n`;
  return set(set(text, 'numvcpus', cpus), 'memsize', memoryMb);
}

/** A flat VMDK descriptor that lets VMware read a raw disk image (the Debian cloud image and the CIDATA disk) in place. */
export function flatVmdkDescriptor(rawFileName, bytes) {
  const sectors = Math.ceil(bytes / 512);
  const cylinders = Math.min(65535, Math.ceil(sectors / (16 * 63)));
  return `# Disk DescriptorFile\nversion=1\nCID=fffffffe\nparentCID=ffffffff\ncreateType="monolithicFlat"\n\nRW ${sectors} FLAT "${rawFileName.replace(/"/g, '')}" 0\n\nddb.adapterType = "lsilogic"\nddb.geometry.cylinders = "${cylinders}"\nddb.geometry.heads = "16"\nddb.geometry.sectors = "63"\nddb.virtualHWVersion = "21"\n`;
}

export const vmware = {
  start: vmx => ['-T', 'ws', 'start', vmx, 'nogui'],
  stop: (vmx, hard) => ['-T', 'ws', 'stop', vmx, hard ? 'hard' : 'soft'],
  reset: vmx => ['-T', 'ws', 'reset', vmx, 'hard'],
  snapshot: (vmx, name) => ['-T', 'ws', 'snapshot', vmx, name],
  restore: (vmx, name) => ['-T', 'ws', 'revertToSnapshot', vmx, name],
  snapshots: vmx => ['-T', 'ws', 'listSnapshots', vmx],
  remove: vmx => ['-T', 'ws', 'deleteVM', vmx],
  running: () => ['-T', 'ws', 'list'],
  setChannel: (vmx, name, value) => ['-T', 'ws', 'writeVariable', vmx, 'guestVar', 'mfe.' + name, value],
  readChannel: (vmx, name) => ['-T', 'ws', 'readVariable', vmx, 'guestVar', 'mfe.' + name],
  clearChannel: (vmx, name) => ['-T', 'ws', 'writeVariable', vmx, 'guestVar', 'mfe.' + name, ''],
  ip: vmx => ['-T', 'ws', 'getGuestIPAddress', vmx]
};
export const vdiskmanager = {
  create: (file, gb) => ['-c', '-s', `${gb}GB`, '-a', 'lsilogic', '-t', '0', file],
  convert: (source, target) => ['-r', source, '-t', '0', target],
  expand: (file, gb) => ['-x', `${gb}GB`, file]
};
export const parseVmwareSnapshots = text => String(text).split(/\r?\n/).slice(1).map(line => line.trim()).filter(Boolean);
export const vmwareRunning = (text, vmx) => String(text).split(/\r?\n/).slice(1).some(line => line.trim().toLowerCase() === String(vmx).toLowerCase());
