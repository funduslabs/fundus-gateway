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
# The images are kept. The secrets go only once the volumes holding them
# are gone: Compose needs the variables of the configuration to read it,
# and a PostgreSQL volume without its .env cannot be used again.
if [ -e demo/.generated/.env ]; then
  docker compose down -v --remove-orphans
else
  # Without its .env, by the project's labels.
  label=label=com.docker.compose.project=$COMPOSE_PROJECT_NAME
  containers=$(docker ps -aq --filter "$label")
  [ -z "$containers" ] || docker rm -f $containers > /dev/null
  volumes=$(docker volume ls -q --filter "$label")
  [ -z "$volumes" ] || docker volume rm $volumes > /dev/null
fi
rm -rf demo/.generated
exec demo/up.sh "$@"
