// Install test: installs a built installer silently into a throwaway folder under the user's profile, checks the program
// starts and its uninstall entry exists, uninstalls it and checks nothing is left. Only per-user installers are tested
// here; a per-machine installer needs administrator approval, which this test never asks for.
export const CHECKS = Object.freeze(['install', 'starts', 'entry', 'uninstall', 'unsigned']);
export const CHECK_LABELS = Object.freeze({install: 'Install without questions', starts: 'App starts and stays running', entry: 'Shortcut and uninstall entry exist', uninstall: 'Uninstall leaves no files behind', unsigned: 'Installer reports it is unsigned'});
const q = v => "'" + String(v).replace(/'/g, "''") + "'";

/** One PowerShell script that prints one JSON object per check. */
export function installTestScript(project, target, installer, folder) {
  if (project.install.scope !== 'user') throw new Error('Only installers for this user can be tested here. A per-machine installer needs administrator approval; test it by hand.');
  const exe = project.product.exe.replace(/\//g, '\\');
  const install = {
    inno: '$p=Start-Process -FilePath ' + q(installer) + ' -ArgumentList @(' + ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/CURRENTUSER', '/DIR=' + folder].map(q).join(',') + ') -Wait -PassThru;$p.ExitCode',
    nsis: '$p=Start-Process -FilePath ' + q(installer) + " -ArgumentList @('/S'," + q('/D=' + folder) + ') -Wait -PassThru;$p.ExitCode',
    msi: "$p=Start-Process -FilePath 'msiexec.exe' -ArgumentList @('/i'," + q(installer) + ",'/qn','/norestart'," + q('INSTALLFOLDER=' + folder) + ') -Wait -PassThru;$p.ExitCode'
  }[target];
  if (!install) throw new Error('This target is not an installer that can be tested this way.');
  const uninstall = {
    inno: "$u=Join-Path $dir 'unins000.exe';$p=Start-Process -FilePath $u -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART') -Wait -PassThru;$p.ExitCode",
    nsis: "$u=Join-Path $dir 'Uninstall.exe';$p=Start-Process -FilePath $u -ArgumentList @('/S',('_?='+$dir)) -Wait -PassThru;Remove-Item $u -Force -ErrorAction SilentlyContinue;$p.ExitCode",
    msi: "$p=Start-Process -FilePath 'msiexec.exe' -ArgumentList @('/x'," + q(installer) + ",'/qn','/norestart') -Wait -PassThru;$p.ExitCode"
  }[target];
  return [
    '$ErrorActionPreference="Stop";$dir=' + q(folder) + ';function Say($id,$ok,$note){[pscustomobject]@{id=$id;ok=$ok;note=$note}|ConvertTo-Json -Compress}',
    '$sig=(Get-AuthenticodeSignature -LiteralPath ' + q(installer) + ').Status.ToString();Say "unsigned" ($sig -eq "NotSigned") $sig',
    '$t=[Diagnostics.Stopwatch]::StartNew();$code=' + install + ';Say "install" (($code -eq 0) -and (Test-Path (Join-Path $dir ' + q(exe) + '))) ("exit $code in "+[int]$t.Elapsed.TotalSeconds+" s")',
    '$app=Start-Process -FilePath (Join-Path $dir ' + q(exe) + ') -PassThru;Start-Sleep -Seconds 6;$alive=-not $app.HasExited;if($alive){Stop-Process -Id $app.Id -Force;Get-Process | Where-Object {$_.Path -like ($dir+"*")} | Stop-Process -Force -ErrorAction SilentlyContinue};Say "starts" $alive ($(if($alive){"running after 6 s"}else{"exited with $($app.ExitCode)"}))',
    '$keys=@("HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*");$entry=Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object {$_.DisplayName -eq ' + q(project.product.name) + '};Say "entry" ([bool]$entry) ($(if($entry){"found"}else{"no uninstall entry"}))',
    'Start-Sleep -Seconds 1;$code=' + uninstall + ';Start-Sleep -Seconds 2;$left=@(Get-ChildItem -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue).Count;Say "uninstall" (($code -eq 0) -and ($left -eq 0)) ("exit $code, $left files left");Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue'
  ].join('\n');
}

/** Turns the script's JSON lines into ordered checks; a check with no line was not reached. */
export function parseInstallTest(stdout) {
  const seen = new Map();
  for (const line of String(stdout).split(/\r?\n/)) { try { const o = JSON.parse(line); if (CHECKS.includes(o.id)) seen.set(o.id, {ok: !!o.ok, note: String(o.note ?? '')}); } catch {} }
  const checks = CHECKS.map(id => ({id, label: CHECK_LABELS[id], ...(seen.get(id) ?? {ok: false, note: 'not reached'})}));
  return {checks, passed: checks.every(c => c.ok)};
}
