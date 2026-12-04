import {guestBootstrapScript} from './domain-controller.js';

/**
 * Answer files. None of them carries a password, a key or personal data:
 *  - Windows: the answer file sets a random Administrator password generated inside the guest during the specialize pass (it never
 *    leaves the guest), skips the machine OOBE pages, and installs the bootstrap as a SYSTEM startup task. The credential the person
 *    gets is delivered later through the hypervisor's transient channel.
 *  - Ubuntu and Debian: cloud-init creates one user with a locked password and the public half of a key pair the app generated; the
 *    private half stays in the app's protected store.
 */
const xml = value => String(value).replace(/[<>&"']/g, c => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'}[c]));
const component = (pass, name, body) => `    <component name="${name}" processorArchitecture="amd64" publicKeyToken="31bf3856ad364e35" language="neutral" versionScope="nonSxS" xmlns:wcm="http://schemas.microsoft.com/WMIConfig/2002/State">\n${body}\n    </component>`;

export function windowsAnswerFile({plan, imageName, computerName}) {
  if (!/^[A-Za-z0-9-]{1,15}$/.test(computerName)) throw new Error('Invalid computer name.');
  const commands = [
    // Every command reads its input from the answer disk; none receives a value from the host at run time.
    "powershell -NoProfile -ExecutionPolicy Bypass -Command \"$d=Get-PSDrive -PSProvider FileSystem|Where-Object{Test-Path (Join-Path $_.Root 'mfe-setup.ps1')}|Select-Object -First 1;New-Item -ItemType Directory -Force C:\\ProgramData\\mfe-setup|Out-Null;Copy-Item (Join-Path $d.Root 'mfe-setup.ps1') C:\\ProgramData\\mfe-setup\\setup.ps1 -Force\"",
    "powershell -NoProfile -ExecutionPolicy Bypass -Command \"$b=New-Object byte[] 24;[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b);$p=[Convert]::ToBase64String($b)+'aA1!';$a=Get-LocalUser|Where-Object{$_.SID -like '*-500'};Set-LocalUser -SID $a.SID -Password (ConvertTo-SecureString $p -AsPlainText -Force);Remove-Variable p,b\"",
    "schtasks.exe /Create /TN mfe-setup /SC ONSTART /RU SYSTEM /RL HIGHEST /F /TR \"powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\\ProgramData\\mfe-setup\\setup.ps1\""
  ];
  const runs = commands.map((command, index) => `          <RunSynchronousCommand wcm:action="add"><Order>${index + 1}</Order><Path>${xml(command)}</Path></RunSynchronousCommand>`).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Written by Material File Encryptor for one recorded guest. It contains no password or personal data. -->
<unattend xmlns="urn:schemas-microsoft-com:unattend">
  <settings pass="windowsPE">
${component('windowsPE', 'Microsoft-Windows-International-Core-WinPE', '      <InputLocale>en-US</InputLocale><SystemLocale>en-US</SystemLocale><UILanguage>en-US</UILanguage><UserLocale>en-US</UserLocale>')}
${component('windowsPE', 'Microsoft-Windows-Setup', `      <DiskConfiguration><Disk wcm:action="add"><DiskID>0</DiskID><WillWipeDisk>true</WillWipeDisk><CreatePartitions>
        <CreatePartition wcm:action="add"><Order>1</Order><Type>EFI</Type><Size>260</Size></CreatePartition>
        <CreatePartition wcm:action="add"><Order>2</Order><Type>MSR</Type><Size>16</Size></CreatePartition>
        <CreatePartition wcm:action="add"><Order>3</Order><Type>Primary</Type><Extend>true</Extend></CreatePartition>
      </CreatePartitions><ModifyPartitions>
        <ModifyPartition wcm:action="add"><Order>1</Order><PartitionID>1</PartitionID><Format>FAT32</Format><Label>System</Label></ModifyPartition>
        <ModifyPartition wcm:action="add"><Order>2</Order><PartitionID>3</PartitionID><Format>NTFS</Format><Label>Windows</Label><Letter>C</Letter></ModifyPartition>
      </ModifyPartitions></Disk></DiskConfiguration>
      <ImageInstall><OSImage><InstallFrom><MetaData wcm:action="add"><Key>/IMAGE/NAME</Key><Value>${xml(imageName)}</Value></MetaData></InstallFrom><InstallTo><DiskID>0</DiskID><PartitionID>3</PartitionID></InstallTo></OSImage></ImageInstall>
      <UserData><AcceptEula>true</AcceptEula></UserData>`)}
  </settings>
  <settings pass="specialize">
${component('specialize', 'Microsoft-Windows-Shell-Setup', `      <ComputerName>${xml(computerName)}</ComputerName><TimeZone>UTC</TimeZone>`)}
${component('specialize', 'Microsoft-Windows-Deployment', `      <RunSynchronous>\n${runs}\n      </RunSynchronous>`)}
  </settings>
  <settings pass="oobeSystem">
${component('oobeSystem', 'Microsoft-Windows-Shell-Setup', `      <OOBE><HideEULAPage>true</HideEULAPage><HideOnlineAccountScreens>true</HideOnlineAccountScreens><HideWirelessSetupInOOBE>true</HideWirelessSetupInOOBE><ProtectYourPC>3</ProtectYourPC><SkipMachineOOBE>true</SkipMachineOOBE><SkipUserOOBE>true</SkipUserOOBE></OOBE>`)}
  </settings>
</unattend>
`;
}

export function windowsSetupFiles({plan, imageName}) {
  const computerName = ('MFE-' + plan.name.replace(/[^A-Za-z0-9]/g, '')).slice(0, 15).toUpperCase();
  return [
    {name: 'autounattend.xml', content: windowsAnswerFile({plan, imageName, computerName})},
    {name: 'mfe-setup.ps1', content: guestBootstrapScript({provider: plan.provider, recordId: plan.id, domain: plan.domain})}
  ];
}

const yamlString = value => JSON.stringify(String(value));

/** cloud-init NoCloud user-data and meta-data. The result report goes to the first serial port, which the host logs to a file. */
export function linuxSetupFiles({plan, publicKey}) {
  if (!/^ssh-ed25519 [A-Za-z0-9+/=]{60,80}( [\w@.-]{0,64})?$/.test(publicKey)) throw new Error('Invalid public key.');
  const packages = plan.edition === 'desktop' ? (plan.family === 'ubuntu' ? ['ubuntu-desktop-minimal'] : ['task-gnome-desktop']) : [];
  if (plan.provider === 'vmware') packages.push(plan.edition === 'desktop' ? 'open-vm-tools-desktop' : 'open-vm-tools');
  const report = `R=$(dpkg-query -W -f='\${Package}=\${Version};' ${packages.length ? packages.join(' ') : 'cloud-init'} 2>/dev/null); printf 'MFE-RESULT {"phase":"done","hostname":"%s","os":"%s","packages":"%s"}\\n' "$(hostname)" "$(. /etc/os-release; echo $PRETTY_NAME)" "$R" > /dev/ttyS0`;
  const userData = `#cloud-config
# Written by Material File Encryptor for one recorded guest. It contains no password or private key.
hostname: ${plan.vmName}
users:
  - name: mfe
    gecos: Material File Encryptor test user
    lock_passwd: true
    shell: /bin/bash
    sudo: "ALL=(ALL) NOPASSWD:ALL"
    ssh_authorized_keys:
      - ${yamlString(publicKey)}
ssh_pwauth: false
disable_root: true
package_update: true
packages:
${packages.map(item => '  - ' + item).join('\n') || '  []'}
growpart:
  mode: auto
  devices: ["/"]
runcmd:
  - [sh, -c, ${yamlString('echo MFE-STATE packages-installed > /dev/ttyS0')}]
${plan.edition === 'desktop' ? `  - [systemctl, set-default, graphical.target]\n` : ''}  - [sh, -c, ${yamlString(report)}]
power_state:
  mode: reboot
  condition: ${plan.edition === 'desktop' ? 'true' : 'false'}
`.replace('packages:\n  []', 'packages: []');
  const metaData = `instance-id: ${plan.id}\nlocal-hostname: ${plan.vmName}\n`;
  return [{name: 'user-data', content: userData}, {name: 'meta-data', content: metaData}];
}

/** The last guard before an answer disk is written: no known secret and nothing that looks like one may be in it. */
export function assertNoSecrets(files, secrets = []) {
  for (const file of files) {
    for (const secret of secrets) if (secret && file.content.includes(secret)) throw new Error(`${file.name} would contain a credential, so it was not written.`);
    if (/<(?:Password|AdministratorPassword|AutoLogon)\b/i.test(file.content)) throw new Error(`${file.name} contains a password element, so it was not written.`);
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(file.content) || /\b(?:passwd|password|plain_text_passwd|hashed_passwd)\s*:/i.test(file.content)) throw new Error(`${file.name} contains a password or private key, so it was not written.`);
  }
  return true;
}
