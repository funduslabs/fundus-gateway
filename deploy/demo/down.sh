#!/bin/sh
# Stops the local demo and keeps its data: demo/up.sh starts it again as it
# was. demo/reset.sh deletes everything instead.
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_FILE=compose.yaml:demo/compose.yaml
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-demo
if [ -e demo/.generated/.env ]; then
  set -a
  . ./demo/.generated/.env
  set +a
fi
docker compose down --remove-orphans
