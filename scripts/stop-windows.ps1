# Stop Prelegal and remove its container. The database is discarded.
# Native commands are checked through $LASTEXITCODE; 'Stop' would turn docker's
# stderr output into terminating errors on Windows PowerShell 5.1.
$ErrorActionPreference = 'Continue'
Set-Location (Join-Path $PSScriptRoot '..')

docker compose down
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host 'Prelegal has stopped.'
