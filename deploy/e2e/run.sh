#!/bin/sh
# Runs the end-to-end sign-in suite (README.md) against the bundle with the
# stub upstream server: writes the gateway's configuration with
# `upstream.allowHttp`, starts the bundle from empty volumes unless
# `E2E_KEEP_RUNNING` names a running one, waits until it is healthy and
# runs the Cucumber features (`E2E_PROFILE=pending` for the pending
# scenario). `--no-build` and other arguments go to `docker compose up`.
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_FILE=compose.yaml:e2e/compose.yaml
# Always a project of its own, whatever the shell sets: it deletes its
# volumes, which must never be those of the bundle you run.
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-e2e

# The bundle's configuration, with plain HTTP allowed for the stub only here.
mkdir -p e2e/.generated
grep -q '^    upstream:$' fundus.config.yaml || {
  echo "fundus.config.yaml has no products.mcp-gateway.upstream section." >&2
  exit 1
}
sed 's/^    upstream:$/    upstream:\
      allowHttp: true/' fundus.config.yaml > e2e/.generated/fundus.config.yaml

[ -e .env ] || ./generate-env.sh
if [ -z "${E2E_KEEP_RUNNING:-}" ]; then
  docker compose down -v --remove-orphans
  docker compose up -d "$@"
fi
./check-health.sh
pnpm --filter @funduslabs/mcp-gateway-e2e test:e2e --profile "${E2E_PROFILE:-default}"
