#!/bin/sh
# Checks a running bundle (CI runs it after `docker compose up`): every
# platform and gateway replica is healthy, the gateway's networks hold only
# what it may reach, the platform is ready through the proxy, and every
# gateway replica serves its manifest and console module and reaches the
# platform's JWKS on its base host. Honours FUNDUS_PORT. The first run up to
# a protected tool call is a separate smoke test.
set -eu

cd "$(dirname "$0")"
base="http://127.0.0.1:${FUNDUS_PORT:-3000}"

# Polls a command once a second until it succeeds or the seconds run out.
retry() {
  seconds=$1
  shift
  while ! "$@" > /dev/null 2>&1; do
    seconds=$((seconds - 1))
    if [ "$seconds" -le 0 ]; then return 1; fi
    sleep 1
  done
}

# Every replica of a service answers /health/ready (the image's health check).
all_healthy() {
  ids=$(docker compose ps --quiet "$1")
  [ "$(echo "$ids" | wc -w)" -ge "$2" ] || return 1
  for id in $ids; do
    [ "$(docker inspect --format '{{.State.Health.Status}}' "$id")" = healthy ] || return 1
  done
}
for service in platform mcp-gateway; do
  echo "Waiting for every $service replica to be healthy"
  retry 180 all_healthy "$service" 2 || {
    echo "Not every $service replica became healthy." >&2
    exit 1
  }
done

# The gateway's networks must not hold Mailpit, SpiceDB or the platform's
# Valkey; the gateway must not be in the platform's network.
project=$(docker compose config --format json | jq -r .name)
for network in fundus database gateway; do
  members=" $(docker network inspect --format '{{range .Containers}}{{.Name}} {{end}}' "${project}_$network")"
  case "$members" in
    *mailpit* | *spicedb* | *" ${project}-valkey-"*)
      echo "${project}_$network holds more than it may: $members" >&2
      exit 1
      ;;
  esac
done
case " $(docker network inspect --format '{{range .Containers}}{{.Name}} {{end}}' "${project}_platform")" in
  *" ${project}-mcp-gateway-"*)
    echo "The gateway is in ${project}_platform." >&2
    exit 1
    ;;
esac

echo "Waiting for $base/health/ready"
retry 180 curl -sf "$base/health/ready" || { echo "The platform did not become ready." >&2; exit 1; }

replicas=$(docker compose ps --quiet mcp-gateway | wc -l)
index=1
while [ "$index" -le "$replicas" ]; do
  run() { docker compose exec -T --index "$index" mcp-gateway "$@"; }
  version=$(run wget -q -O - http://127.0.0.1:3000/fundus-manifest.json | jq -er .version)
  run wget -q -O /dev/null "http://127.0.0.1:3000/module/$version/mf-manifest.json" || {
    echo "Replica $index does not serve the console module $version." >&2
    exit 1
  }
  run wget -q -O /dev/null http://fundus.localhost:3000/api/platform/v1/auth/oauth/jwks || {
    echo "Replica $index does not reach the platform's JWKS." >&2
    exit 1
  }
  echo "Replica $index serves $(run wget -q -O - http://127.0.0.1:3000/version)"
  index=$((index + 1))
done
