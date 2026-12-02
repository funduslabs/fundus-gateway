#!/bin/sh
# Runs the benchmark of the call path (README.md, ADR 0024) against the
# bundle: writes the configuration it needs (`upstream.allowHttp` for the
# stub, plain HTTP to the webhook receiver's fixed address, and request
# limits per client address, tenant and credential that one load
# generator with one token does not hit; the counters still run on every
# request), starts the bundle with one gateway instance from empty volumes unless
# `BENCH_KEEP_RUNNING` names a running one, waits until it is healthy and
# runs `benchmark/run.ts`, which scales the gateway to two instances for
# the horizontal check. Exits non-zero when a threshold is missed.
# `--no-build` and other arguments go to `docker compose up`.
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_FILE=compose.yaml:e2e/benchmark/compose.yaml
# A project of its own, whatever the shell sets: it deletes its volumes,
# which must never be those of the bundle you run.
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-benchmark
# The image built from this checkout gets a tag of its own, so it never
# replaces the bundle's `fundus-mcp-gateway:dev` of another checkout.
export FUNDUS_MCP_GATEWAY_IMAGE="${FUNDUS_MCP_GATEWAY_IMAGE:-fundus-mcp-gateway:benchmark}"
export MCP_GATEWAY_REPLICAS=1
export PLATFORM_REPLICAS="${BENCH_PLATFORM_REPLICAS:-2}"

mkdir -p e2e/benchmark/.generated
for line in '^platform:$' '^      secret: ${env:MCP_GATEWAY_PLATFORM_SECRET}$' '^    upstream:$' '^  webhooks:$'; do
  grep -q "$line" fundus.config.yaml || {
    echo "fundus.config.yaml has no line matching $line." >&2
    exit 1
  }
done
sed -e 's/^platform:$/platform:\
  rateLimits:\
    requestsPerClient: 100000000/' \
  -e 's/^      secret: ${env:MCP_GATEWAY_PLATFORM_SECRET}$/&\
      rateLimits:\
        perTenant: 100000000\
        perCredential: 100000000/' \
  -e 's/^    upstream:$/    upstream:\
      allowHttp: true/' \
  -e 's/^  webhooks:$/  webhooks:\
    allowHttp: true\
    allowedPrivateAddresses: [10.89.251.20]/' \
  fundus.config.yaml > e2e/benchmark/.generated/fundus.config.yaml

[ -e .env ] || ./generate-env.sh
if [ -z "${BENCH_KEEP_RUNNING:-}" ]; then
  docker compose down -v --remove-orphans
  docker compose up -d "$@"
fi
./check-health.sh
pnpm --filter @funduslabs/mcp-gateway-e2e benchmark
