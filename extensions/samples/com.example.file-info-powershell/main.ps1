# Sample file action for Windows PowerShell: one JSON request in, one JSON answer out.
$ErrorActionPreference = 'Stop'
$request = [Console]::In.ReadLine() | ConvertFrom-Json
$answer = [ordered]@{ protocol = 'mfe-extension/1'; requestId = $request.requestId; ok = $true }
try {
  $item = Get-Item -LiteralPath $request.context.file.path
  $report = "Name: $($item.Name)`r`nSize: $($item.Length) bytes`r`nModified: $($item.LastWriteTimeUtc.ToString('u'))`r`n"
  $answer.createFiles = @(@{ name = "$($item.Name).info.txt"; content = $report })
  $answer.message = "Saved $($item.Name).info.txt."
} catch {
  $answer.ok = $false
  $answer.error = "The file could not be read: $($_.Exception.Message)"
}
[Console]::Out.WriteLine(($answer | ConvertTo-Json -Compress -Depth 4))
