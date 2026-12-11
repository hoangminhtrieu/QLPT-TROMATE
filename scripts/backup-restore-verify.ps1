<#
.SYNOPSIS
  US-119 - Backup + verified restore for TroMate (MySQL).
.DESCRIPTION
  1. Dumps the source database with mysqldump (single-transaction, routines, triggers).
  2. Restores the dump into a throw-away database (<source>_restore_check) on the SAME server.
  3. Compares exact row counts of every table between source and restored copy.
  4. Drops the throw-away database. Exit code 0 only if every table matches.
  Never touches the source database (read-only dump). Default target is the isolated TEST server (3307).
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\backup-restore-verify.ps1
  powershell -ExecutionPolicy Bypass -File scripts\backup-restore-verify.ps1 -Port 3306 -Database tromate -User root
#>
param(
  [string]$Host_ = '127.0.0.1',
  [int]$Port = 3307,
  [string]$Database = 'tromate_test',
  [string]$User = 'root',
  [string]$Password = '',
  [string]$BackupDir = (Join-Path (Split-Path $PSScriptRoot -Parent) 'backups'),
  [string]$MysqlBin = 'C:\Program Files\MySQL\MySQL Server 8.4\bin'
)

$ErrorActionPreference = 'Stop'
$mysql = Join-Path $MysqlBin 'mysql.exe'
$dump = Join-Path $MysqlBin 'mysqldump.exe'
$restoreDb = "${Database}_restore_check"
$conn = @("--host=$Host_", "--port=$Port", "--user=$User")
if ($Password) { $conn += "--password=$Password" }

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$file = Join-Path $BackupDir "$Database-$stamp.sql"

Write-Host "[1/4] Backup $Database@${Host_}:$Port -> $file"
& $dump @conn --single-transaction --routines --triggers --default-character-set=utf8mb4 --result-file=$file $Database
if ($LASTEXITCODE -ne 0) { throw 'mysqldump failed' }
$sizeKb = [math]::Round((Get-Item $file).Length / 1kb, 1)
Write-Host "      dump size: $sizeKb KB"

function Get-RowCounts([string]$db) {
  $tables = & $mysql @conn -N -B -e "SELECT table_name FROM information_schema.tables WHERE table_schema='$db' AND table_type='BASE TABLE' ORDER BY table_name"
  $result = [ordered]@{}
  foreach ($t in $tables) {
    $c = & $mysql @conn -N -B -e "SELECT COUNT(*) FROM ``$db``.``$t``"
    $result[$t] = [int64]$c
  }
  return $result
}

try {
  Write-Host "[2/4] Restore into throw-away database $restoreDb"
  & $mysql @conn -e "DROP DATABASE IF EXISTS ``$restoreDb``; CREATE DATABASE ``$restoreDb`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  if ($LASTEXITCODE -ne 0) { throw 'cannot create restore database' }
  # mysql.exe reads the dump via redirection through cmd to stay byte-exact (UTF-8)
  $args = ($conn + @('--default-character-set=utf8mb4', $restoreDb)) -join ' '
  cmd /c "`"$mysql`" $args < `"$file`""
  if ($LASTEXITCODE -ne 0) { throw 'restore failed' }

  Write-Host '[3/4] Compare exact row counts per table'
  $src = Get-RowCounts $Database
  $dst = Get-RowCounts $restoreDb
  $bad = @()
  foreach ($k in $src.Keys) {
    if (-not $dst.Contains($k) -or $dst[$k] -ne $src[$k]) { $bad += "$k (source=$($src[$k]) restored=$($dst[$k]))" }
  }
  if ($src.Count -ne $dst.Count) { $bad += "table count differs: source=$($src.Count) restored=$($dst.Count)" }
  $rows = ($src.Values | Measure-Object -Sum).Sum
  Write-Host "      tables: $($src.Count), total rows: $rows"
  if ($bad.Count -gt 0) { $bad | ForEach-Object { Write-Host "      MISMATCH: $_" -ForegroundColor Red }; throw 'restore verification FAILED' }
  Write-Host '[4/4] RESTORE VERIFIED: every table matches the source.' -ForegroundColor Green
}
finally {
  & $mysql @conn -e "DROP DATABASE IF EXISTS ``$restoreDb``" | Out-Null
}
