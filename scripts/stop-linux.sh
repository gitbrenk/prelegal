#!/usr/bin/env bash
# Stop Prelegal and remove its container. The database is discarded.
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose down
echo "Prelegal has stopped."
