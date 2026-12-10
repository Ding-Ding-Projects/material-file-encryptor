// The virtual disk target: a dynamically expanding VHDX holding the payload, made with diskpart so it works on Windows
// editions without Hyper-V. It runs elevated because attaching a disk needs administrator rights; the disk is always
// detached again, even when copying fails. The script takes its values from {{PARAMS}} and never from the project text.
export const VHDX_MIN_MB = 64;

/** Disk size in MB for a payload: a fifth extra for NTFS overhead, at least 64 MB. */
export function vhdxSizeMb(bytes) { return Math.max(VHDX_MIN_MB, Math.ceil(bytes * 1.2 / (1024 * 1024)) + 16); }

/** NTFS volume labels hold 32 characters and none of these. */
export function vhdxLabel(name) { return String(name).replace(/[*?\/\\|.,;:+=\[\]<>"]/g, '').slice(0, 32) || 'App'; }

/** PowerShell for encodePowerShell(): params {disk, payload, list, label, bytes}. Returns {files, sizeMb}. */
export function vhdxScript() {
  return String.raw`
$p=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{{PARAMS}}'))|ConvertFrom-Json
$size=[Math]::Max(${VHDX_MIN_MB},[Math]::Ceiling($p.bytes*1.2/1MB)+16)
$label=($p.label -replace '[*?/\\|.,;:+=\[\]<>"]','');if($label.Length -gt 32){$label=$label.Substring(0,32)};if(-not $label){$label='App'}
if(Test-Path -LiteralPath $p.disk){Remove-Item -LiteralPath $p.disk -Force}
$script=Join-Path $env:TEMP ('mfe-vhdx-'+[guid]::NewGuid().ToString('N')+'.txt')
function Run-Diskpart($lines){[IO.File]::WriteAllLines($script,$lines);$o=& diskpart.exe /s $script 2>&1|Out-String;if($LASTEXITCODE){throw "diskpart: $o"}}
$attached=$false
try{
  Run-Diskpart @("create vdisk file=""$($p.disk)"" maximum=$size type=expandable","select vdisk file=""$($p.disk)""","attach vdisk","create partition primary","format fs=ntfs label=""$label"" quick","assign")
  $attached=$true
  $vol=Get-DiskImage -ImagePath $p.disk|Get-Disk|Get-Partition|Get-Volume|Where-Object DriveLetter|Select-Object -First 1
  if(-not $vol){throw 'The new disk has no drive letter.'}
  $root=$vol.DriveLetter+':\'
  $n=0
  foreach($rel in [IO.File]::ReadAllLines($p.list)){if(-not $rel){continue};$to=Join-Path $root $rel;New-Item -ItemType Directory -Force -Path (Split-Path $to)|Out-Null;Copy-Item -LiteralPath (Join-Path $p.payload $rel) -Destination $to -Force;$n++}
  @{files=$n;sizeMb=$size}
}finally{
  if($attached){try{Run-Diskpart @("select vdisk file=""$($p.disk)""","detach vdisk")}catch{}}
  Remove-Item -LiteralPath $script -Force -ErrorAction SilentlyContinue
}`;
}
