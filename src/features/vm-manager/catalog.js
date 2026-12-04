/**
 * Providers, the guest matrix and their compatibility. Every combination is listed; a combination the manager cannot complete
 * in one click stays visible with its exact reason instead of being hidden or claimed.
 */
export const PROVIDERS = Object.freeze({
  virtualbox: {
    name: 'VirtualBox', publisher: /Oracle/i, chocolatey: {id: 'virtualbox', minimum: '7.0.0'}, cli: 'VBoxManage.exe', minimumVersion: '7.0.0',
    en: 'Oracle VirtualBox, managed through VBoxManage. Material VirtualBox installs the same VirtualBox host and is used when present.', yue: 'Oracle VirtualBox，經 VBoxManage 管理。如果裝咗 Material VirtualBox，就會用佢裝嘅同一套 VirtualBox。'
  },
  vmware: {
    name: 'VMware Workstation', publisher: /VMware|Broadcom/i, chocolatey: {id: 'vmware-workstation', minimum: '17.0.0'}, cli: 'vmrun.exe', minimumVersion: '17.0.0',
    en: 'VMware Workstation, managed through vmrun and a written .vmx configuration.', yue: 'VMware Workstation，經 vmrun 同寫好嘅 .vmx 設定管理。'
  }
});
export const PROVIDER_IDS = Object.freeze(Object.keys(PROVIDERS));

/**
 * Official media. Windows guests use Microsoft Evaluation Center media; Ubuntu and Debian use their official cloud images, which
 * boot without an installer and are configured by cloud-init from a small CIDATA disk the manager writes.
 */
export const GUESTS = Object.freeze({
  'windows-11': {
    family: 'windows', name: 'Windows 11 Enterprise (evaluation)', nameYue: 'Windows 11 企業版（評估版）', edition: 'desktop', domainController: false,
    media: {kind: 'iso', page: 'https://www.microsoft.com/en-us/evalcenter/download-windows-11-enterprise', url: 'https://go.microsoft.com/fwlink/?linkid=2289029&clcid=0x409&culture=en-us&country=us', digest: 'none-published', imageName: /Windows 11 Enterprise Evaluation$/i},
    defaults: {cpus: 2, memoryMb: 4096, diskGb: 64}, minimum: {cpus: 2, memoryMb: 4096, diskGb: 64}, firmware: 'efi', tpm: true, osType: {virtualbox: 'Windows11_64', vmware: 'windows11-64'}
  },
  'windows-server-core': {
    family: 'windows', name: 'Windows Server 2025 Standard, Server Core (evaluation)', nameYue: 'Windows Server 2025 Standard，Server Core（評估版）', edition: 'core', domainController: true,
    media: {kind: 'iso', page: 'https://www.microsoft.com/en-us/evalcenter/download-windows-server-2025', url: 'https://go.microsoft.com/fwlink/?linkid=2293312&clcid=0x409&culture=en-us&country=us', digest: 'none-published', imageName: /^Windows Server 2025 Standard Evaluation$/i},
    defaults: {cpus: 2, memoryMb: 2048, diskGb: 40}, minimum: {cpus: 1, memoryMb: 2048, diskGb: 32}, firmware: 'efi', tpm: false, osType: {virtualbox: 'Windows2025_64', vmware: 'windows2022srvnext-64'}
  },
  'windows-server-desktop': {
    family: 'windows', name: 'Windows Server 2025 Standard, Desktop Experience (evaluation)', nameYue: 'Windows Server 2025 Standard，桌面體驗（評估版）', edition: 'desktop', domainController: true,
    media: {kind: 'iso', page: 'https://www.microsoft.com/en-us/evalcenter/download-windows-server-2025', url: 'https://go.microsoft.com/fwlink/?linkid=2293312&clcid=0x409&culture=en-us&country=us', digest: 'none-published', imageName: /^Windows Server 2025 Standard Evaluation \(Desktop Experience\)$/i},
    defaults: {cpus: 2, memoryMb: 4096, diskGb: 48}, minimum: {cpus: 1, memoryMb: 2048, diskGb: 36}, firmware: 'efi', tpm: false, osType: {virtualbox: 'Windows2025_64', vmware: 'windows2022srvnext-64'}
  },
  'ubuntu-server': {
    family: 'ubuntu', name: 'Ubuntu Server 24.04 LTS', nameYue: 'Ubuntu Server 24.04 LTS', edition: 'server', domainController: false,
    media: {kind: 'cloud-image', base: 'https://cloud-images.ubuntu.com/releases/noble/release/', file: 'ubuntu-24.04-server-cloudimg-amd64.vmdk', sums: 'SHA256SUMS', algorithm: 'sha256', signature: 'SHA256SUMS.gpg', format: 'vmdk'},
    defaults: {cpus: 2, memoryMb: 2048, diskGb: 20}, minimum: {cpus: 1, memoryMb: 1024, diskGb: 10}, firmware: 'bios', packages: ['open-vm-tools'], osType: {virtualbox: 'Ubuntu_64', vmware: 'ubuntu-64'}
  },
  'ubuntu-desktop': {
    family: 'ubuntu', name: 'Ubuntu Desktop 24.04 LTS (minimal desktop on the official cloud image)', nameYue: 'Ubuntu Desktop 24.04 LTS（官方雲端映像加精簡桌面）', edition: 'desktop', domainController: false,
    media: {kind: 'cloud-image', base: 'https://cloud-images.ubuntu.com/releases/noble/release/', file: 'ubuntu-24.04-server-cloudimg-amd64.vmdk', sums: 'SHA256SUMS', algorithm: 'sha256', signature: 'SHA256SUMS.gpg', format: 'vmdk'},
    defaults: {cpus: 2, memoryMb: 4096, diskGb: 32}, minimum: {cpus: 2, memoryMb: 3072, diskGb: 25}, firmware: 'bios', packages: ['ubuntu-desktop-minimal', 'open-vm-tools-desktop'], osType: {virtualbox: 'Ubuntu_64', vmware: 'ubuntu-64'}
  },
  'debian-server': {
    family: 'debian', name: 'Debian 12 (bookworm) server', nameYue: 'Debian 12（bookworm）伺服器', edition: 'server', domainController: false,
    media: {kind: 'cloud-image', base: 'https://cloud.debian.org/images/cloud/bookworm/latest/', file: 'debian-12-genericcloud-amd64.raw', sums: 'SHA512SUMS', algorithm: 'sha512', format: 'raw'},
    defaults: {cpus: 2, memoryMb: 2048, diskGb: 20}, minimum: {cpus: 1, memoryMb: 1024, diskGb: 10}, firmware: 'bios', packages: ['open-vm-tools'], osType: {virtualbox: 'Debian_64', vmware: 'debian12-64'}
  },
  'debian-desktop': {
    family: 'debian', name: 'Debian 12 (bookworm) with the GNOME desktop', nameYue: 'Debian 12（bookworm）連 GNOME 桌面', edition: 'desktop', domainController: false,
    media: {kind: 'cloud-image', base: 'https://cloud.debian.org/images/cloud/bookworm/latest/', file: 'debian-12-genericcloud-amd64.raw', sums: 'SHA512SUMS', algorithm: 'sha512', format: 'raw'},
    defaults: {cpus: 2, memoryMb: 4096, diskGb: 32}, minimum: {cpus: 2, memoryMb: 3072, diskGb: 25}, firmware: 'bios', packages: ['task-gnome-desktop', 'open-vm-tools-desktop'], osType: {virtualbox: 'Debian_64', vmware: 'debian12-64'}
  }
});
export const GUEST_IDS = Object.freeze(Object.keys(GUESTS));

/** The exact reason a provider and guest combination cannot be completed in one click, or null when it can. */
export function combinationGap(provider, guest) {
  if (!PROVIDERS[provider] || !GUESTS[guest]) return 'Unknown provider or guest.';
  if (provider === 'vmware' && guest === 'windows-11') return 'Windows 11 needs a virtual TPM. VMware Workstation only offers one on an encrypted virtual machine, which needs an encryption password that vmrun must be given on every operation; this manager does not handle that password yet. Use VirtualBox for Windows 11.';
  return null;
}

/** Every provider and guest combination with its availability, for the compatibility table. */
export function compatibilityMatrix() {
  return PROVIDER_IDS.flatMap(provider => GUEST_IDS.map(guest => ({provider, guest, available: combinationGap(provider, guest) === null, reason: combinationGap(provider, guest), domainController: GUESTS[guest].domainController})));
}

/** Prerequisites the host needs for one plan. Each item names its official source and how it is verified. */
export function hostPrerequisites(provider, guest) {
  const p = PROVIDERS[provider], g = GUESTS[guest];
  const items = [
    {id: 'chocolatey', kind: 'host', name: 'Chocolatey', source: 'https://community.chocolatey.org/install.ps1', verify: 'choco --version readback'},
    {id: provider, kind: 'host', name: p.name, source: `chocolatey package "${p.chocolatey.id}"`, verify: `Authenticode publisher matches ${p.publisher.source}, ${p.cli} --version is at least ${p.minimumVersion}`},
    {id: 'media:' + guest, kind: 'media', name: g.name, source: g.media.kind === 'iso' ? g.media.page : g.media.base + g.media.file, verify: g.media.kind === 'iso' ? 'Install image name read from install.wim; Microsoft publishes no digest, so the received bytes are pinned by their own SHA-256' : `${g.media.algorithm.toUpperCase()} from the official ${g.media.sums}`}
  ];
  if (g.family === 'windows') items.push({id: 'guest-tools:' + provider, kind: 'guest', name: provider === 'virtualbox' ? 'VirtualBox Guest Additions' : 'VMware Tools', source: provider === 'virtualbox' ? 'VBoxGuestAdditions.iso shipped with VirtualBox' : 'windows.iso shipped with VMware Workstation', verify: 'service running inside the guest, reported back by the setup script'});
  else items.push({id: 'guest-packages:' + guest, kind: 'guest', name: (g.packages ?? []).join(', '), source: g.family === 'ubuntu' ? 'the official Ubuntu archive' : 'the official Debian archive', verify: 'dpkg-query readback reported on the serial console'});
  if (g.domainController) items.push({id: 'adds', kind: 'guest', name: 'Active Directory Domain Services and DNS Server', source: 'Windows Server features on the installation media', verify: 'Get-WindowsFeature readback and controller health checks'});
  if (provider === 'vmware' && g.media?.format === 'raw') items.push({id: 'vdiskmanager', kind: 'host', name: 'vmware-vdiskmanager', source: 'installed with VMware Workstation', verify: 'present beside vmrun.exe'});
  return items;
}

/** Version text compare for dotted numeric versions such as 7.1.4 or 17.6.2. */
export function atLeast(version, minimum) {
  const a = String(version).match(/\d+/g)?.map(Number) ?? [], b = String(minimum).match(/\d+/g).map(Number);
  for (let index = 0; index < b.length; index++) { const delta = (a[index] ?? 0) - b[index]; if (delta) return delta > 0; }
  return true;
}
