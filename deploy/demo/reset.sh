#!/bin/sh
# Deletes the local demo, its volumes and its generated secrets and state,
# then starts and seeds it again from scratch (demo/up.sh; arguments are
# passed on).
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_FILE=compose.yaml:demo/compose.yaml
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-demo
if [ -e demo/.generated/.env ]; then
  set -a
  . ./demo/.generated/.env
  set +a
fi
# The images are kept; Compose needs the variables of the configuration to read it.
docker compose down -v --remove-orphans 2> /dev/null || true
rm -rf demo/.generated
exec demo/up.sh "$@"
