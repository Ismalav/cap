# Attend la fermeture de l'appli, copie la nouvelle version par-dessus et relance. Journal : %TEMP%\cap-maj.log
$cfg = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'maj.json') | ConvertFrom-Json
$vers = ([string]$cfg.vers).TrimEnd('\')
$log = Join-Path $env:TEMP 'cap-maj.log'
Set-Content -LiteralPath $log -Value "Mise à jour vers $($cfg.version)" -Encoding UTF8
try { Wait-Process -Id ([int]$cfg.pid) -Timeout 60 -ErrorAction Stop } catch {}
for ($i = 0; $i -lt 60; $i++) {
  $reste = Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($cfg.exe)) -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($vers + '\', [StringComparison]::OrdinalIgnoreCase) }
  if (-not $reste) { break }
  Start-Sleep -Milliseconds 500
}
Start-Sleep -Milliseconds 500
& robocopy.exe ([string]$cfg.de) $vers /E /R:15 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
Add-Content -LiteralPath $log -Value "Copie : code $LASTEXITCODE" -Encoding UTF8
foreach ($e in $cfg.env.PSObject.Properties) { Set-Item -Path "env:$($e.Name)" -Value $e.Value }
Start-Process -FilePath (Join-Path $vers $cfg.exe)
