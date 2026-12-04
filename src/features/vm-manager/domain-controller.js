/**
 * One-click domain controller: validation of the nonsecret forest and domain values, the guest-side PowerShell that installs
 * Active Directory Domain Services and DNS, promotes the server and checks its health, and the parser for the health report.
 *
 * The script contains no password. It reads the generated credential from the hypervisor's transient guest channel (a VirtualBox
 * transient guest property or a VMware runtime guestinfo variable), which is never written to the answer file or to disk on the host.
 */
const FQDN = /^(?=.{3,64}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,61}[a-z0-9]$/;
const NETBIOS = /^[A-Z0-9][A-Z0-9-]{0,14}$/;
export const FUNCTIONAL_LEVELS = Object.freeze({Win2016: 'Windows Server 2016', Win2025: 'Windows Server 2025'});
const RESERVED_TLDS = ['com', 'net', 'org'];

export function validateDomain(input) {
  const fail = (field, message) => { throw Object.assign(new Error(message), {field: 'domain.' + field}); };
  const name = String(input.name ?? '').trim().toLowerCase();
  if (!FQDN.test(name)) fail('name', 'Enter a domain name such as lab.internal, with at least two parts.');
  const tld = name.split('.').pop();
  if (RESERVED_TLDS.includes(tld)) fail('name', 'Use a name you own or a private suffix such as .internal or .test, not a public .com, .net or .org name.');
  const netbios = String(input.netbios ?? name.split('.')[0]).trim().toUpperCase();
  if (!NETBIOS.test(netbios)) fail('netbios', 'The short (NetBIOS) name needs 1 to 15 letters, digits or hyphens.');
  const level = input.functionalLevel ?? 'Win2025';
  if (!Object.hasOwn(FUNCTIONAL_LEVELS, level)) fail('functionalLevel', 'Choose a forest functional level from the list.');
  const siteName = String(input.siteName ?? 'Default-First-Site-Name').trim();
  if (!/^[A-Za-z0-9-]{1,63}$/.test(siteName)) fail('siteName', 'The site name needs letters, digits or hyphens.');
  return Object.freeze({name, netbios, functionalLevel: level, siteName});
}

/** PowerShell single-quoted literal. Only validated values reach it, and this still escapes them. */
const ps = value => "'" + String(value).replaceAll("'", "''") + "'";

/**
 * The guest bootstrap that the answer file installs as a SYSTEM startup task. It is written once per guest and is idempotent per
 * phase: tools, credential, promotion, health. Each phase records its progress in C:\ProgramData\mfe-setup\phase.txt.
 */
export function guestBootstrapScript({provider, recordId, domain = null}) {
  const channel = provider === 'virtualbox'
    ? `function Get-Channel($n){$e=Join-Path $env:ProgramFiles 'Oracle\\VirtualBox Guest Additions\\VBoxControl.exe';if(-not(Test-Path $e)){return $null};$o=& $e --nologo guestproperty get "/MFE/$n" 2>$null;if($o -match '^Value: (.*)$'){return $Matches[1]};return $null}
function Set-Channel($n,$v){$e=Join-Path $env:ProgramFiles 'Oracle\\VirtualBox Guest Additions\\VBoxControl.exe';& $e --nologo guestproperty set "/MFE/$n" $v | Out-Null}`
    : `function Get-Channel($n){$e=Join-Path $env:ProgramFiles 'VMware\\VMware Tools\\vmtoolsd.exe';if(-not(Test-Path $e)){return $null};$o=& $e --cmd "info-get guestinfo.mfe.$n" 2>$null;if($LASTEXITCODE -eq 0 -and $o){return [string]$o};return $null}
function Set-Channel($n,$v){$e=Join-Path $env:ProgramFiles 'VMware\\VMware Tools\\vmtoolsd.exe';& $e --cmd "info-set guestinfo.mfe.$n $v" | Out-Null}`;
  const tools = provider === 'virtualbox'
    ? `$m=Get-PSDrive -PSProvider FileSystem|ForEach-Object{Join-Path $_.Root 'VBoxWindowsAdditions.exe'}|Where-Object{Test-Path $_}|Select-Object -First 1
if(-not $m){throw 'The Guest Additions disc is not attached.'}
$cert=Join-Path (Split-Path $m) 'cert\\VBoxCertUtil.exe';if(Test-Path $cert){& $cert add-trusted-publisher (Join-Path (Split-Path $m) 'cert\\vbox*.cer') --root (Join-Path (Split-Path $m) 'cert\\vbox*.cer') | Out-Null}
Start-Process -FilePath $m -ArgumentList '/S' -Wait`
    : `$m=Get-PSDrive -PSProvider FileSystem|ForEach-Object{Join-Path $_.Root 'setup64.exe'}|Where-Object{Test-Path $_}|Select-Object -First 1
if(-not $m){throw 'The VMware Tools disc is not attached.'}
Start-Process -FilePath $m -ArgumentList '/S','/v','"/qn REBOOT=R"' -Wait`;
  const promote = domain ? `
  'promote' {
    Report 'promoting' ''
    $s=Wait-Secret
    $null=Install-WindowsFeature -Name AD-Domain-Services,DNS -IncludeManagementTools
    $f=Get-WindowsFeature -Name AD-Domain-Services,DNS|Where-Object{-not $_.Installed}
    if($f){throw ('Windows features did not install: '+(($f|ForEach-Object Name) -join ', '))}
    Import-Module ADDSDeployment
    Set-Phase 'health'
    Install-ADDSForest -DomainName ${ps(domain.name)} -DomainNetbiosName ${ps(domain.netbios)} -ForestMode ${ps(domain.functionalLevel)} -DomainMode ${ps(domain.functionalLevel)} -InstallDns -SafeModeAdministratorPassword $s -NoRebootOnCompletion:$false -Force | Out-Null
    exit 0
  }
  'health' {
    Report 'checking' ''
    $deadline=(Get-Date).AddMinutes(20);$r=$null
    while((Get-Date) -lt $deadline){
      try{
        $svc=@('NTDS','DNS','Netlogon','Kdc','W32Time')|ForEach-Object{$x=Get-Service $_ -ErrorAction Stop;[pscustomobject]@{name=$_;running=($x.Status -eq 'Running')}}
        $d=Get-ADDomain -ErrorAction Stop;$dc=Get-ADDomainController -ErrorAction Stop
        $srv=@(Resolve-DnsName -Type SRV ('_ldap._tcp.dc._msdcs.'+${ps(domain.name)}) -Server 127.0.0.1 -ErrorAction Stop)
        $dcdiag=& dcdiag.exe /test:Services /test:Advertising /test:FSMOCheck /q 2>&1;$diagOk=($LASTEXITCODE -eq 0)
        $r=[ordered]@{phase='done';domain=$d.DNSRoot;netbios=$d.NetBIOSName;controller=$dc.HostName;forestMode=[string](Get-ADForest).ForestMode;services=$svc;srvRecords=$srv.Count;dcdiag=$diagOk;dcdiagOutput=(($dcdiag|Select-Object -Last 20) -join "\`n")}
        if(($svc|Where-Object{-not $_.running}).Count -eq 0 -and $srv.Count -gt 0 -and $diagOk){break}
      }catch{$r=[ordered]@{phase='checking';error=$_.Exception.Message}}
      Start-Sleep -Seconds 30
    }
    Report 'health' ($r|ConvertTo-Json -Compress -Depth 4)
    Set-Phase 'finished'
    Unregister-ScheduledTask -TaskName 'mfe-setup' -Confirm:$false -ErrorAction SilentlyContinue
    exit 0
  }` : `
  'promote' { Set-Phase 'health' }
  'health' {
    Report 'health' ([ordered]@{phase='done';computer=$env:COMPUTERNAME;os=(Get-CimInstance Win32_OperatingSystem).Caption}|ConvertTo-Json -Compress)
    Set-Phase 'finished'
    Unregister-ScheduledTask -TaskName 'mfe-setup' -Confirm:$false -ErrorAction SilentlyContinue
    exit 0
  }`;
  return `# Material File Encryptor guest setup for record ${recordId}. Runs as SYSTEM at startup until it finishes.
$ErrorActionPreference='Stop'
$dir=Join-Path $env:ProgramData 'mfe-setup';New-Item -ItemType Directory -Force -Path $dir | Out-Null
$phaseFile=Join-Path $dir 'phase.txt'
function Set-Phase($p){Set-Content -LiteralPath $phaseFile -Value $p -Encoding ASCII}
function Get-Phase{if(Test-Path $phaseFile){(Get-Content -LiteralPath $phaseFile -Raw).Trim()}else{'tools'}}
${channel}
function Report($state,$detail){try{Set-Channel 'state' $state;if($detail){Set-Channel 'result' $detail}}catch{}; Add-Content -LiteralPath (Join-Path $dir 'progress.log') -Value ((Get-Date -Format o)+' '+$state)}
function Wait-Secret{
  $deadline=(Get-Date).AddMinutes(30)
  while((Get-Date) -lt $deadline){$v=Get-Channel 'secret';if($v){Set-Channel 'secret-received' '1';return (ConvertTo-SecureString $v -AsPlainText -Force)};Start-Sleep -Seconds 5}
  throw 'The setup credential did not arrive from the host.'
}
try{
switch(Get-Phase){
  'tools' {
    ${tools.replaceAll('\n', '\n    ')}
    Set-Phase 'credential';Restart-Computer -Force;exit 0
  }
  'credential' {
    Report 'waiting-for-credential' ''
    $s=Wait-Secret
    $admin=Get-LocalUser | Where-Object{$_.SID -like '*-500'}
    Set-LocalUser -SID $admin.SID -Password $s -PasswordNeverExpires $true
    Enable-LocalUser -SID $admin.SID
    Set-Phase 'promote'
    Report 'credential-set' ''
    Restart-Computer -Force;exit 0
  }${promote}
  'finished' { Unregister-ScheduledTask -TaskName 'mfe-setup' -Confirm:$false -ErrorAction SilentlyContinue; exit 0 }
}
}catch{Report 'failed' (@{phase=(Get-Phase);error=$_.Exception.Message}|ConvertTo-Json -Compress);exit 1}
`;
}

/** Parses the guest's health report. A domain controller is healthy only when every check passed. */
export function parseHealth(text, domain) {
  let value;
  try { value = JSON.parse(text); } catch { return {healthy: false, reason: 'The guest health report could not be read.'}; }
  if (value.phase !== 'done') return {healthy: false, reason: value.error ? 'The guest reported: ' + String(value.error).slice(0, 300) : 'The guest has not finished its checks.'};
  if (!domain) return {healthy: true, summary: `${value.computer ?? 'The guest'} is running ${value.os ?? 'Windows'}.`};
  const stopped = (value.services ?? []).filter(item => !item.running).map(item => item.name);
  const problems = [];
  if (String(value.domain).toLowerCase() !== domain.name) problems.push(`the domain is ${value.domain}, not ${domain.name}`);
  if (stopped.length) problems.push('services not running: ' + stopped.join(', '));
  if (!(value.srvRecords > 0)) problems.push('DNS has no domain controller SRV record');
  if (value.dcdiag !== true) problems.push('dcdiag reported failures');
  return problems.length ? {healthy: false, reason: 'The domain controller is not healthy: ' + problems.join('; ') + '.', report: value} : {healthy: true, summary: `${value.controller} is a healthy domain controller for ${value.domain} (${value.netbios}).`, report: value};
}

/** Recovery steps shown with every domain controller result. */
export function recoverySteps(domain) {
  return [
    `Sign in to the guest as ${domain.netbios}\\Administrator with the credential shown once after setup, or from the saved copy in this app.`,
    'The Directory Services Restore Mode password is the same credential. Restart into it with: bcdedit /set safeboot dsrepair, then shutdown /r /t 0.',
    'Before changing the controller, take a snapshot from this manager. Restore the "after setup" snapshot to return to the working domain.',
    'If health checks fail later, run dcdiag /v inside the guest and check that the DNS Server and Netlogon services are running.'
  ];
}
