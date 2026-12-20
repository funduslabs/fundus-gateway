#!/bin/sh
# Runs the benchmark of the call path (../README.md) against the
# bundle of deploy/: writes the configuration it needs (`upstream.isHttpAllowed` for the
# stub, and request limits per client address, tenant and credential that one load
# generator with one token does not hit; the counters still run on every
# request), starts the bundle with one gateway instance from empty volumes unless
# `BENCH_KEEP_RUNNING` names a running one, waits until it is healthy and
# runs `run.ts`, which scales the gateway to two instances for
# the horizontal check. Exits non-zero when a threshold is missed.
# `--no-build` and other arguments go to `docker compose up`.
set -eu

bench=$(cd "$(dirname "$0")" && pwd)
cd "$bench/../../../../deploy"
export COMPOSE_FILE=compose.yaml:../apps/service-mcp-gateway/bench/call-path/compose.yaml
# A project of its own, whatever the shell sets: it deletes its volumes,
# which must never be those of the bundle you run.
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-benchmark
# The images built from this checkout get tags of their own, so they never
# replace the bundle's `fundus-mcp-gateway:dev` and `module-mcp-gateway:dev`
# of another checkout.
export FUNDUS_MCP_GATEWAY_IMAGE="${FUNDUS_MCP_GATEWAY_IMAGE:-fundus-mcp-gateway:benchmark}"
export FUNDUS_MCP_GATEWAY_MODULE_IMAGE="${FUNDUS_MCP_GATEWAY_MODULE_IMAGE:-module-mcp-gateway:benchmark}"
export MCP_GATEWAY_REPLICAS=1
export PLATFORM_REPLICAS="${BENCH_PLATFORM_REPLICAS:-2}"

mkdir -p "$bench/.generated"
grep -q '^    wayOut:$' fundus.config.yaml || {
  echo "fundus.config.yaml has no way out of the gateway's section." >&2
  exit 1
}
sed -e 's/^    wayOut:$/    upstream:\
      isHttpAllowed: true\
    wayOut:/' \
  fundus.config.yaml > "$bench/.generated/fundus.config.yaml"
grep -q '^gateway:$' gateway.config.yaml || {
  echo "gateway.config.yaml has no section gateway." >&2
  exit 1
}
sed -e 's/^gateway:$/gateway:\
  rateLimits:\
    perTenant: 100000000\
    perCredential: 100000000\
    perClient: 100000000/' gateway.config.yaml > "$bench/.generated/gateway.config.yaml"

[ -e .env ] || ./generate-env.sh
if [ -z "${BENCH_KEEP_RUNNING:-}" ]; then
  docker compose down -v --remove-orphans
  docker compose up -d "$@"
fi
./check-health.sh
node "$bench/run.ts"
