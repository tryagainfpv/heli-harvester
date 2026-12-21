param(
  [string]$CommitMessage = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$GitExe = "C:\Users\David\AppData\Local\GitHubDesktop\app-4.0.0\resources\app\git\cmd\git.exe"

# 1. Fast-sync Windows Desktop Edition
& powershell.exe -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "build-win.ps1") -FastSync

# 2. Push to GitHub Pages (if a commit message is provided)
if ($CommitMessage -ne "") {
  & $GitExe -C $RepoRoot add index.html style.css js/ assets/ desktop/ .gitignore
  & $GitExe -C $RepoRoot commit -m $CommitMessage
  & $GitExe -C $RepoRoot push deploy main
  Write-Host "Both Windows Desktop Edition & GitHub Pages updated!"
} else {
  Write-Host "Windows Desktop Edition synced. Pass -CommitMessage '...' to also commit & push to GitHub Pages."
}
