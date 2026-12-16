#!/bin/sh
# Checks a running bundle (CI runs it after `docker compose up`): every
# platform and gateway replica is healthy, the gateway's networks hold only
# what it may reach, the platform is ready through the proxy and has
# registered the gateway, and every gateway replica serves its manifest and
# console module and reaches the platform's JWKS on its base host. Ports and
# replica counts come from the Compose configuration (.env included). The
# first run up to a protected tool call is a separate smoke test.
set -eu

cd "$(dirname "$0")"
config=$(docker compose config --format json)
project=$(printf '%s\n' "$config" | jq -r .name)
base="http://$(docker compose port proxy 3000)"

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

# Every container of a service, stopped ones included, is healthy (the
# image's health check on /health/ready), and there are as many as configured.
all_healthy() {
  ids=$(docker compose ps --all --quiet "$1")
  [ "$(echo "$ids" | wc -w)" -eq "$2" ] || return 1
  for id in $ids; do
    [ "$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id")" = healthy ] || return 1
  done
}
for service in platform mcp-gateway; do
  replicas=$(printf '%s\n' "$config" | jq -r --arg service "$service" '.services[$service].deploy.replicas // 1')
  echo "Waiting for $replicas $service replicas to be healthy"
  retry 180 all_healthy "$service" "$replicas" || {
    echo "Not every $service replica became healthy." >&2
    exit 1
  }
done

# Every replica joined every network of its service: Compose before 2.20
# attaches the further replicas of a scaled service to only one, and the
# platform then cannot reach the gateway.
for service in platform mcp-gateway; do
  expected=$(printf '%s\n' "$config" | jq -r --arg service "$service" \
    '. as $config | .services[$service].networks | keys[] | $config.networks[.].name' | sort | tr '\n' ' ')
  ids=$(docker compose ps --quiet "$service") || exit 1
  for id in $ids; do
    actual=$(docker inspect --format '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}} {{end}}' "$id" |
      tr ' ' '\n' | sed '/^$/d' | sort | tr '\n' ' ')
    [ "$actual" = "$expected" ] || {
      echo "$(docker inspect --format '{{.Name}}' "$id" | tr -d /) is in the networks $actual instead of $expected;" \
        "Compose 2.20 or later attaches every replica to all of them (docker compose version)." >&2
      exit 1
    }
  done
done

# The gateway's networks must not hold Mailpit, SpiceDB or the platform's
# Valkey; the gateway must not be in the platform's network.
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

# The platform reads the gateway's manifest at start and every minute; a
# manifest it cannot use keeps the gateway unavailable to tenants.
registered() {
  [ "$(docker compose exec -T postgres psql -U postgres -d fundus -tAc \
    "select status from platform.registry_product where slug = 'mcp-gateway'")" = available ]
}
echo "Waiting for the platform to register the gateway"
retry 150 registered || {
  echo "The platform did not register the gateway as available." >&2
  exit 1
}

replicas=$(docker compose ps --quiet mcp-gateway | wc -l)
index=1
while [ "$index" -le "$replicas" ]; do
  run() { docker compose exec -T --index "$index" mcp-gateway "$@"; }
  version=$(run wget -q -O - http://127.0.0.1:3000/.well-known/fundus-manifest | jq -er .version)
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
