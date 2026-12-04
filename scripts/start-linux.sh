#!/usr/bin/env bash
# Build and start Prelegal in Docker at http://localhost:8000.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. Install Docker Engine: https://docs.docker.com/engine/install/" >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker is not running. Start the Docker daemon (sudo systemctl start docker) and try again." >&2
  exit 1
fi

docker compose up --build --detach --wait
echo "Prelegal is running at http://localhost:8000"
