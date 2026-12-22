# What Dreaming's uninstaller (app-common.nsh) takes away outside the program folder: the setup's cache, and
# with -RemoveData its own data folder (%APPDATA%\Dreaming App). Never a memory folder: the memory hooks and
# rules go by resources/memory-uninstall.py, each only while unchanged.
param(
  [Parameter(Mandatory = $true)][string]$InstallDir,
  [switch]$RemoveData
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 3
$script:failed = $false
function Fail([string]$what, $err) { Write-Output "Could not remove ${what}: $($err.Exception.Message)"; $script:failed = $true }
function Folder([string]$name) {
  $value = [Environment]::GetEnvironmentVariable($name)
  if (-not $value -or -not [IO.Path]::IsPathRooted($value) -or -not [IO.Directory]::Exists($value)) { throw "$name does not name a folder." }
  [IO.Path]::GetFullPath($value).TrimEnd('\')
}
if (-not [IO.Path]::IsPathRooted($InstallDir)) { throw 'InstallDir must be an absolute path.' }
$install = [IO.Path]::GetFullPath($InstallDir).TrimEnd('\')
$data = Join-Path (Folder 'APPDATA') 'Dreaming App'

$long = { param($p) if ($p.StartsWith('\\?\')) { $p } elseif ($p.StartsWith('\\')) { '\\?\UNC\' + $p.Substring(2) } else { '\\?\' + $p } }
# A link inside is removed itself; what it points to is never entered.
function Remove-Tree([string]$path) {
  $dir = New-Object IO.DirectoryInfo (& $long $path)
  if (-not $dir.Exists) { return }
  if ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint) { $dir.Delete(); return }
  foreach ($entry in $dir.EnumerateFileSystemInfos()) {
    if ($entry -is [IO.DirectoryInfo]) { Remove-Tree $entry.FullName }
    else { $entry.Attributes = [IO.FileAttributes]::Normal; $entry.Delete() }
  }
  $dir.Attributes = [IO.FileAttributes]::Directory
  $dir.Delete()
}
function Remove-Folder([string]$path, [string]$what) {
  if (-not [IO.Directory]::Exists($path)) { return }
  try { Remove-Tree $path; Write-Output "Removed $what ($path)." } catch { Fail "$what ($path)" $_ }
}

Remove-Folder (Join-Path (Folder 'LOCALAPPDATA') 'dreaming-app-updater') 'the setup cache'
if ($RemoveData) { Remove-Folder $data "Dreaming's data" }
if ($script:failed) { exit 2 }
exit 0
