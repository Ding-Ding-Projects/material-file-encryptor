// The build tools each target needs, pinned by version. Hashes are pinned on first use: the first verified copy's SHA-256
// is written to pins.json, and any later copy with a different hash is refused until the person trusts it again. The
// catalogue below records where each tool comes from; it never ships a hash this app could not check itself.
import path from 'node:path';

export const TOOLCHAINS = Object.freeze({
  inno: {id: 'inno', name: 'Inno Setup', version: '6.4.3', exe: 'ISCC.exe', source: 'https://files.jrsoftware.org/is/6/innosetup-6.4.3.exe', kind: 'inno-installer',
    found: ['%LOCALAPPDATA%\\Programs\\Inno Setup 6\\ISCC.exe', '%ProgramFiles(x86)%\\Inno Setup 6\\ISCC.exe', '%ProgramFiles%\\Inno Setup 6\\ISCC.exe']},
  nsis: {id: 'nsis', name: 'NSIS', version: '3.11', exe: 'makensis.exe', source: 'https://downloads.sourceforge.net/project/nsis/NSIS%203/3.11/nsis-3.11.zip', kind: 'zip', inner: 'nsis-3.11',
    found: ['%ProgramFiles(x86)%\\NSIS\\makensis.exe', '%ProgramFiles%\\NSIS\\makensis.exe']},
  msi: {id: 'msi', name: 'WiX', version: '5.0.2', exe: 'wix.exe', source: 'dotnet tool install wix --version 5.0.2', kind: 'dotnet-tool', found: ['%USERPROFILE%\\.dotnet\\tools\\wix.exe']},
  squirrel: {id: 'squirrel', name: 'Squirrel.Windows', version: '2.0.1', exe: 'tools\\Squirrel.exe', source: 'https://www.nuget.org/api/v2/package/squirrel.windows/2.0.1', kind: 'zip', found: []},
  sfx: {id: 'sfx', name: '7-Zip', version: '24.09', exe: '7zr.exe', source: 'https://www.7-zip.org/a/lzma2409.7z', kind: '7z-sdk', bootstrap: 'https://www.7-zip.org/a/7zr.exe', module: 'bin\\7zSD.sfx', found: []},
  zip: {id: 'zip', name: 'Built in', version: 'app', exe: null, source: null, kind: 'builtin', found: []},
  vhdx: {id: 'vhdx', name: 'Windows disk tools', version: 'Windows', exe: null, source: null, kind: 'builtin', found: [], windowsOnly: true}
});

/** Expands %VAR% from `env`; an unset variable makes the path unusable rather than pointing somewhere else. */
export function expandPath(template, env) {
  let missing = false;
  const out = template.replace(/%([^%]+)%/g, (_, name) => { const value = env[name]; if (!value) missing = true; return value ?? ''; });
  return missing ? null : out;
}

/** Where a downloaded tool lives inside the app's own data folder. */
export function toolHome(dataDir, id) { return path.win32.join(dataDir, 'installer-tools', id + '-' + TOOLCHAINS[id].version); }

/** Candidate executable paths for a tool, the app's own copy first. */
export function candidates(id, {dataDir, env}) {
  const t = TOOLCHAINS[id];
  if (!t.exe) return [];
  const own = path.win32.join(toolHome(dataDir, id), t.kind === 'zip' && t.inner ? t.inner : '', t.exe);
  return [own, ...t.found.map(f => expandPath(f, env)).filter(Boolean)];
}

/** Compares a tool's hash with the pin. Returns {state: 'pinned'|'new'|'changed'} and never accepts a changed hash silently. */
export function checkPin(pins, id, file, sha256) {
  const pin = pins[id];
  if (!pin) return {state: 'new'};
  if (pin.file.toLowerCase() === file.toLowerCase() && pin.sha256 === sha256) return {state: 'pinned'};
  if (pin.sha256 === sha256) return {state: 'pinned'};
  return {state: 'changed', expected: pin.sha256};
}

/** PowerShell (as a list of steps for the runner) that fetches a missing tool into the app's own folder. */
export function fetchPlan(id, {dataDir}) {
  const t = TOOLCHAINS[id], home = toolHome(dataDir, id);
  const q = v => "'" + String(v).replace(/'/g, "''") + "'";
  switch (t.kind) {
    case 'inno-installer': return [{say: 'Downloading Inno Setup ' + t.version, ps: '$f=Join-Path $env:TEMP ' + q('innosetup-' + t.version + '.exe') + ';Invoke-WebRequest -UseBasicParsing -Uri ' + q(t.source) + ' -OutFile $f;$p=Start-Process -FilePath $f -ArgumentList @(' + ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/CURRENTUSER', '/PORTABLE=1', '/DIR=' + home].map(q).join(',') + ') -Wait -PassThru;Remove-Item $f -Force;if($p.ExitCode -ne 0){throw "Inno Setup install exited with $($p.ExitCode)"}'}];
    case 'zip': return [{say: 'Downloading ' + t.name + ' ' + t.version, ps: '$f=Join-Path $env:TEMP ' + q(id + '-' + t.version + '.zip') + ';Invoke-WebRequest -UseBasicParsing -Uri ' + q(t.source) + ' -OutFile $f;New-Item -ItemType Directory -Force -Path ' + q(home) + '|Out-Null;Expand-Archive -LiteralPath $f -DestinationPath ' + q(home) + ' -Force;Remove-Item $f -Force'}];
    case 'dotnet-tool': return [{say: 'Installing WiX ' + t.version + ' with dotnet', ps: '$d=Get-Command dotnet -ErrorAction SilentlyContinue;if(-not $d){throw "The .NET SDK is needed for WiX. Install it, then build again."};& dotnet tool install wix --version ' + t.version + ' --tool-path ' + q(home) + ';if($LASTEXITCODE){throw "dotnet tool install exited with $LASTEXITCODE"};& (Join-Path ' + q(home) + " 'wix.exe') extension add WixToolset.UI.wixext/" + t.version + ' --global'}];
    case '7z-sdk': return [{say: 'Downloading 7-Zip ' + t.version + ' and its installer module', ps: 'New-Item -ItemType Directory -Force -Path ' + q(home) + '|Out-Null;$r=Join-Path ' + q(home) + " '7zr.exe';Invoke-WebRequest -UseBasicParsing -Uri " + q(t.bootstrap) + ' -OutFile $r;$a=Join-Path $env:TEMP ' + q('lzma-' + t.version + '.7z') + ';Invoke-WebRequest -UseBasicParsing -Uri ' + q(t.source) + ' -OutFile $a;& $r x $a ("-o"+' + q(home) + ') -y|Out-Null;if($LASTEXITCODE){throw "7zr exited with $LASTEXITCODE"};Remove-Item $a -Force'}];
    default: return [];
  }
}
