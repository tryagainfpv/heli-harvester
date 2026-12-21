param(
  [switch]$FastSync,
  [string]$OutDir = "C:\Users\David\Documents\Heli-Harvest-Desktop",
  [string]$ElectronVersion = "35.7.5"
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$DesktopDir = $PSScriptRoot

$ExePath = Join-Path $OutDir "Heli-Harvest.exe"
$AppDir  = Join-Path $OutDir "resources\app"
$GameDest = Join-Path $OutDir "resources\game"
$CacheDir = Join-Path $env:LOCALAPPDATA "HeliHarvestBuildCache"
$ZipPath  = Join-Path $CacheDir "electron-v$ElectronVersion-win32-x64.zip"

function Sync-GameFiles {
  Write-Host "Syncing latest game files -> $GameDest ..."
  New-Item -ItemType Directory -Force -Path $AppDir | Out-Null
  New-Item -ItemType Directory -Force -Path $GameDest | Out-Null

  Copy-Item -Force (Join-Path $DesktopDir "main.js") (Join-Path $AppDir "main.js")
  Copy-Item -Force (Join-Path $DesktopDir "package.json") (Join-Path $AppDir "package.json")
  $IconSrc = Join-Path $DesktopDir "icon.ico"
  if (Test-Path $IconSrc) {
    Copy-Item -Force $IconSrc (Join-Path $AppDir "icon.ico")
  }

  Copy-Item -Force (Join-Path $RepoRoot "index.html") (Join-Path $GameDest "index.html")
  Copy-Item -Force (Join-Path $RepoRoot "style.css") (Join-Path $GameDest "style.css")
  robocopy (Join-Path $RepoRoot "js") (Join-Path $GameDest "js") /MIR /NFL /NDL /NJH /NJS /NC /NS | Out-Null
  robocopy (Join-Path $RepoRoot "assets") (Join-Path $GameDest "assets") /MIR /NFL /NDL /NJH /NJS /NC /NS | Out-Null
  Write-Host "Game files synced cleanly!"
}

if ($FastSync -and (Test-Path $ExePath)) {
  Sync-GameFiles
  Write-Host "DONE (FastSync): $ExePath"
  exit 0
}

# Download official Electron win32-x64 runtime once (cached in LocalAppData)
New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
if (-not (Test-Path $ZipPath)) {
  $Url = "https://github.com/electron/electron/releases/download/v$ElectronVersion/electron-v$ElectronVersion-win32-x64.zip"
  Write-Host "Downloading official Electron v$ElectronVersion runtime..."
  Invoke-WebRequest -Uri $Url -OutFile $ZipPath -UseBasicParsing
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
if (-not (Test-Path $ExePath)) {
  Write-Host "Extracting Electron runtime -> $OutDir ..."
  Expand-Archive -Path $ZipPath -DestinationPath $OutDir -Force
  $DefaultExe = Join-Path $OutDir "electron.exe"
  if (Test-Path $DefaultExe) {
    Move-Item -Force $DefaultExe $ExePath
  }
  # Remove default_app.asar so Electron boots our resources\app\main.js directly
  $DefaultAsar = Join-Path $OutDir "resources\default_app.asar"
  if (Test-Path $DefaultAsar) { Remove-Item -Force $DefaultAsar }
}

function Stamp-ExeIcon {
  $IconSrc = Join-Path $DesktopDir "icon.ico"
  if (-not (Test-Path $IconSrc) -or -not (Test-Path $ExePath)) { return }
  New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
  $Rcedit = Join-Path $CacheDir "rcedit-x64.exe"
  if (-not (Test-Path $Rcedit)) {
    Write-Host "Downloading rcedit-x64.exe to stamp Heli-Harvest.exe icon..."
    Invoke-WebRequest -Uri "https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe" -OutFile $Rcedit -UseBasicParsing
  }
  & $Rcedit $ExePath --set-icon $IconSrc --set-version-string "ProductName" "Heli-Harvest" --set-version-string "FileDescription" "Heli-Harvest"
  if ($LASTEXITCODE -ne 0) {
    Write-Warning "Could not stamp icon on Heli-Harvest.exe (is the app currently running?)."
  } else {
    Write-Host "Stamped Heli-Harvest logo icon into $ExePath!"
  }
}

Sync-GameFiles
Stamp-ExeIcon

# Create/refresh Desktop shortcut for easy 1-click launch
$Wsh = New-Object -ComObject WScript.Shell
$ShortcutPath = Join-Path ([Environment]::GetFolderPath("Desktop")) "Heli-Harvest.lnk"
$Shortcut = $Wsh.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $ExePath
$Shortcut.WorkingDirectory = $OutDir
$Shortcut.IconLocation = "$ExePath,0"
$Shortcut.Description = "Heli-Harvest (Windows Desktop Edition)"
$Shortcut.Save()
try { Start-Process -FilePath "ie4uinit.exe" -ArgumentList "-show" -NoNewWindow -ErrorAction SilentlyContinue } catch {}

Write-Host "SUCCESS! Windows app ready at: $ExePath"
Write-Host "Desktop shortcut created at: $ShortcutPath"
