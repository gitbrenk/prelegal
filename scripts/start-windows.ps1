# Build and start Prelegal in Docker (http://localhost:8000 by default).
# Native commands are checked through $LASTEXITCODE; 'Stop' would turn docker's
# stderr output into terminating errors on Windows PowerShell 5.1.
$ErrorActionPreference = 'Continue'
Set-Location (Join-Path $PSScriptRoot '..')

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error 'Docker is not installed. Install Docker Desktop: https://docs.docker.com/desktop/setup/install/windows-install/'
    exit 1
}
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Error 'Docker is not running. Start Docker Desktop and try again.'
    exit 1
}

docker compose up --build --detach --wait
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$port = (docker compose port app 8000) -replace '.*:', ''
Write-Host "Prelegal is running at http://localhost:$port"
