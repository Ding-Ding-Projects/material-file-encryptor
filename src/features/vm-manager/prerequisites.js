import {PROVIDERS, atLeast} from './catalog.js';

/**
 * Host probe and acquisition scripts. They are static PowerShell; the only inputs are fixed provider ids, so nothing a person
 * types reaches script text. Every acquisition is followed by a readback in the same run.
 */
const PREAMBLE = "$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';";
const signer = "function Sig($f){if(-not $f -or -not(Test-Path -LiteralPath $f)){return $null};$s=Get-AuthenticodeSignature -LiteralPath $f;[ordered]@{status=[string]$s.Status;subject=[string]$s.SignerCertificate.Subject}}";
const find = "function Find($names){foreach($n in $names){if($n -and (Test-Path -LiteralPath $n)){return $n}};return $null}";
const uninstall = "function Installed($pattern){foreach($k in 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'){Get-ItemProperty $k -ErrorAction SilentlyContinue|Where-Object{$_.DisplayName -match $pattern}|Select-Object -First 1 DisplayName,DisplayVersion,InstallLocation}}";

export const PROBE_SCRIPT = PREAMBLE + signer + ';' + find + ';' + uninstall + `;
$id=[Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
$choco=Get-Command choco.exe -ErrorAction SilentlyContinue
$mvb=Installed '^Material VirtualBox'
$vbDir=if($env:VBOX_MSI_INSTALL_PATH){$env:VBOX_MSI_INSTALL_PATH}elseif($mvb.InstallLocation){$mvb.InstallLocation}else{Join-Path $env:ProgramFiles 'Oracle\\VirtualBox'}
$vbm=Find @((Join-Path $vbDir 'VBoxManage.exe'))
$vbVersion=if($vbm){(& $vbm --version 2>$null|Select-Object -First 1)}else{$null}
$vmDir=Find @((Join-Path \${env:ProgramFiles(x86)} 'VMware\\VMware Workstation'),(Join-Path $env:ProgramFiles 'VMware\\VMware Workstation'))
$vmrun=if($vmDir){Find @((Join-Path $vmDir 'vmrun.exe'))}else{$null}
$vmVersion=if($vmrun){((& $vmrun 2>&1|Select-String -Pattern 'vmrun version ([0-9.]+)').Matches.Groups[1].Value)}else{$null}
$vmProduct=Installed '^VMware Workstation'
$os=Get-CimInstance Win32_OperatingSystem
$drive=Get-PSDrive -Name ($env:LOCALAPPDATA.Substring(0,1))
$hostOnly=$null;if($vbm){$h=& $vbm list hostonlyifs 2>$null|Select-String -Pattern '^Name:\\s+(.+)$'|Select-Object -First 1;if($h){$hostOnly=$h.Matches.Groups[1].Value.Trim()}}
[ordered]@{
 elevated=$id.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
 build=[Environment]::OSVersion.Version.ToString()
 memoryMb=[int]([int64]$os.TotalVisibleMemorySize/1024)
 freeDiskGb=[int]($drive.Free/1GB)
 hyperV=[bool]((Get-CimInstance Win32_ComputerSystem).HypervisorPresent)
 chocolatey=[ordered]@{present=[bool]$choco;version=if($choco){[string](& choco.exe --version)}else{$null}}
 virtualbox=[ordered]@{cli=$vbm;version=$vbVersion;signature=(Sig $vbm);manager=(Find @((Join-Path $vbDir 'VirtualBox.exe')));vmWindow=(Find @((Join-Path $vbDir 'VirtualBoxVM.exe')));additions=(Find @((Join-Path $vbDir 'VBoxGuestAdditions.iso')));hostOnlyAdapter=$hostOnly;materialVirtualBox=if($mvb){[ordered]@{name=$mvb.DisplayName;version=$mvb.DisplayVersion;location=$mvb.InstallLocation}}else{$null}}
 vmware=[ordered]@{cli=$vmrun;version=$vmVersion;product=if($vmProduct){$vmProduct.DisplayVersion}else{$null};signature=(Sig $vmrun);vdiskmanager=if($vmDir){Find @((Join-Path $vmDir 'vmware-vdiskmanager.exe'))}else{$null};toolsIso=if($vmDir){Find @((Join-Path $vmDir 'windows.iso'))}else{$null};manager=if($vmDir){Find @((Join-Path $vmDir 'vmware.exe'))}else{$null}}
}`;

/** Installs Chocolatey through its official script, then reads its version back. Needs an administrator approval. */
export const INSTALL_CHOCOLATEY_SCRIPT = PREAMBLE + "[Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor 3072;$f=Join-Path $env:TEMP ('choco-install-'+[guid]::NewGuid().ToString('N')+'.ps1');try{Invoke-WebRequest -UseBasicParsing -Uri 'https://community.chocolatey.org/install.ps1' -OutFile $f;$sig=Get-AuthenticodeSignature -LiteralPath $f;if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Chocolatey Software'){throw ('The Chocolatey install script is not validly signed by Chocolatey Software ('+$sig.Status+').')};& $f}finally{Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue};$c=Join-Path $env:ProgramData 'chocolatey\\bin\\choco.exe';if(-not(Test-Path $c)){throw 'Chocolatey did not install.'};@{version=[string](& $c --version)}";

/** Installs one provider package. Chocolatey's own package checksums are verified by Chocolatey; the probe that follows checks the publisher. */
export function installProviderScript(provider) {
  const p = PROVIDERS[provider];
  if (!p) throw new Error('Unknown provider.');
  return PREAMBLE + `$c=(Get-Command choco.exe -ErrorAction SilentlyContinue).Source;if(-not $c){$c=Join-Path $env:ProgramData 'chocolatey\\bin\\choco.exe'};if(-not(Test-Path $c)){throw 'Chocolatey is not installed.'};$o=& $c upgrade ${p.chocolatey.id} -y --no-progress --limit-output 2>&1;$code=$LASTEXITCODE;@{exitCode=$code;output=(($o|Select-Object -Last 15) -join [char]10)}`;
}

/** Reads the install image names from a Windows ISO without changing it: mount read-only, list install.wim, dismount. */
export const WINDOWS_IMAGE_NAMES_SCRIPT = PREAMBLE + "$p=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{{PARAMS}}'))|ConvertFrom-Json;$m=Mount-DiskImage -ImagePath $p.iso -Access ReadOnly -PassThru;try{$l=($m|Get-Volume).DriveLetter;$w=Join-Path ($l+':\\sources') 'install.wim';if(-not(Test-Path $w)){$w=Join-Path ($l+':\\sources') 'install.esd'};@{images=@(Get-WindowsImage -ImagePath $w|ForEach-Object{@{index=[int]$_.ImageIndex;name=[string]$_.ImageName}})}}finally{Dismount-DiskImage -ImagePath $p.iso|Out-Null}";

/** Decides, from one probe, which host prerequisites are present and verified. */
export function evaluateHost(probe, provider) {
  const p = PROVIDERS[provider], tool = probe?.[provider] ?? {};
  const signed = tool.signature?.status === 'Valid' && p.publisher.test(tool.signature?.subject ?? '');
  const versionOk = !!tool.version && atLeast(tool.version, p.minimumVersion);
  const rows = [
    {id: 'chocolatey', present: probe?.chocolatey?.present === true, verified: probe?.chocolatey?.present === true, detail: probe?.chocolatey?.version ? 'Chocolatey ' + probe.chocolatey.version : 'Not installed'},
    {id: provider, present: !!tool.cli, verified: !!tool.cli && signed && versionOk,
      detail: !tool.cli ? 'Not installed' : !signed ? `${p.cli} is not signed by the expected publisher (${tool.signature?.status ?? 'no signature'})` : !versionOk ? `Version ${tool.version} is older than ${p.minimumVersion}` : `${p.name} ${tool.version}, signed by ${(/CN=([^,]+)/.exec(tool.signature.subject) ?? [])[1] ?? 'the publisher'}`}
  ];
  if (provider === 'virtualbox') rows.push({id: 'guest-tools:virtualbox', present: !!tool.additions, verified: !!tool.additions, detail: tool.additions ? 'Guest Additions disc found' : 'VBoxGuestAdditions.iso is missing from the VirtualBox folder'});
  if (provider === 'vmware') {
    rows.push({id: 'guest-tools:vmware', present: !!tool.toolsIso, verified: !!tool.toolsIso, detail: tool.toolsIso ? 'VMware Tools disc found' : 'windows.iso is missing from the VMware Workstation folder'});
    rows.push({id: 'vdiskmanager', present: !!tool.vdiskmanager, verified: !!tool.vdiskmanager, detail: tool.vdiskmanager ? 'vmware-vdiskmanager found' : 'vmware-vdiskmanager is missing'});
  }
  return {rows, ready: rows.every(row => row.verified), materialVirtualBox: provider === 'virtualbox' ? probe?.virtualbox?.materialVirtualBox ?? null : null};
}

/** Parses an official checksum list (SHA256SUMS or SHA512SUMS) and returns the digest for one file name. */
export function digestFor(text, file, algorithm) {
  const length = algorithm === 'sha512' ? 128 : 64;
  for (const line of String(text).split(/\r?\n/)) {
    const match = new RegExp(`^([a-f0-9]{${length}})\\s+\\*?(.+)$`, 'i').exec(line.trim());
    if (match && match[2] === file) return match[1].toLowerCase();
  }
  return null;
}
