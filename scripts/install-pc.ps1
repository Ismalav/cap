# Installe ou met à jour l'application sur ce PC. Les données (%APPDATA%\CapDonnees) ne sont jamais touchées.
$ErrorActionPreference = "Stop"
$racine = Split-Path $PSScriptRoot -Parent
$nom = (Get-Content -Raw -Encoding UTF8 (Join-Path $racine "app.config.json") | ConvertFrom-Json).name
$source = Join-Path $racine "release\win-unpacked"
$dest = Join-Path $env:LOCALAPPDATA "Programs\$nom"
$exe = Join-Path $dest "$nom.exe"
if (-not (Test-Path (Join-Path $source "$nom.exe"))) { throw "Compilation introuvable : lance npm run dist:pc" }
if (Get-Process | Where-Object { $_.Path -eq $exe }) { throw "$nom est ouvert. Ferme-le puis relance l'installation." }
& robocopy $source $dest /E /R:3 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copie impossible (code $LASTEXITCODE)" }
$apk = Join-Path $racine "release\app.apk"
if (Test-Path $apk) {
  New-Item -ItemType Directory -Force (Join-Path $dest "telephone") | Out-Null
  Copy-Item $apk (Join-Path $dest "telephone\app.apk") -Force
}
$sh = New-Object -ComObject WScript.Shell
foreach ($dossier in @([Environment]::GetFolderPath("Programs"), [Environment]::GetFolderPath("Desktop"))) {
  $l = $sh.CreateShortcut((Join-Path $dossier "$nom.lnk"))
  $l.TargetPath = $exe; $l.WorkingDirectory = $dest; $l.Save()
}
Write-Output "$nom est installé dans $dest"
exit 0
