#!/bin/sh
# The smoke test of the Compose bundle of deploy/ (README.md, "First run"):
# writes the installation's configuration with `upstream.allowHttp` and
# `webhooks.allowHttp` for the stub MCP server and the webhook receiver,
# starts the bundle with both (compose.yaml next to this script) from empty
# volumes unless `SMOKE_KEEP_RUNNING` names a running one, waits until it is
# healthy and runs the scripted first run (deploy/first-run.sh): from the
# operator's sign-in to a tool called through the platform proxy and the
# events at the tenant's webhook. `--no-build` and other arguments go to
# `docker compose up`.
set -eu

smoke=$(cd "$(dirname "$0")" && pwd)
cd "$smoke/../../deploy"
export COMPOSE_FILE=compose.yaml:../scripts/smoke-test/compose.yaml
# Always a project of its own, whatever the shell sets: it deletes its
# volumes, which must never be those of the bundle you run.
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-smoke-test

# The bundle's configuration, with plain HTTP allowed for the stub and the
# webhook receiver (its fixed address in compose.yaml), only here.
mkdir -p "$smoke/.generated"
for section in '^    upstream:$' '^  webhooks:$'; do
  grep -q "$section" fundus.config.yaml || {
    echo "fundus.config.yaml has no section matching $section." >&2
    exit 1
  }
done
sed -e 's/^    upstream:$/    upstream:\
      allowHttp: true/' -e 's/^  webhooks:$/  webhooks:\
    allowHttp: true\
    allowedPrivateAddresses:\
      - 10.89.252.10/' fundus.config.yaml > "$smoke/.generated/fundus.config.yaml"

[ -e .env ] || ./generate-env.sh
if [ -z "${SMOKE_KEEP_RUNNING:-}" ]; then
  docker compose down -v --remove-orphans
  docker compose up -d "$@"
fi
./check-health.sh
MCP_SERVER_URL=http://mcp-stub:4000/mcp \
  WEBHOOK_URL=http://webhook-receiver:4100/webhook \
  WEBHOOK_INBOX_URL="http://127.0.0.1:${WEBHOOK_RECEIVER_PORT:-4100}/deliveries" \
  MAILPIT_URL="http://127.0.0.1:${MAILPIT_PORT:-8025}" \
  FUNDUS_CONNECT_TO=fundus.localhost:3000:127.0.0.1:3000 \
  FUNDUS_PSQL="docker compose exec -T postgres psql -U postgres -d fundus" \
  ./first-run.sh
