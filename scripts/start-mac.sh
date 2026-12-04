#!/usr/bin/env bash
# Build and start Prelegal in Docker at http://localhost:8000.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. Install Docker Desktop: https://docs.docker.com/desktop/setup/install/mac-install/" >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker is not running. Start Docker Desktop (open -a Docker) and try again." >&2
  exit 1
fi

docker compose up --build --detach --wait
echo "Prelegal is running at http://localhost:8000"
