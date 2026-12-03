#!/bin/sh
# Runs the end-to-end suite (README.md) against the bundle with the stub
# upstream servers and the webhook receiver, or with `E2E_SUITE=first-run`
# the scripted first run (first-run.sh): writes the installation's
# configuration with `upstream.allowHttp`, `webhooks.allowHttp`, the
# template `stub-desk` and fast definition checks, starts the bundle from empty volumes unless
# `E2E_KEEP_RUNNING` names a running one, waits until it is healthy and
# runs the Cucumber features (`E2E_PROFILE=pending` for scenarios
# tagged `@pending`, none today) or the first run. Both create the one tenant, so each needs a
# bundle of its own. `--no-build` and other arguments go to
# `docker compose up`.
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_FILE=compose.yaml:e2e/compose.yaml
# Always a project of its own, whatever the shell sets: it deletes its
# volumes, which must never be those of the bundle you run.
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-e2e

# The bundle's configuration, with plain HTTP allowed for the stubs and the
# webhook receiver (its fixed address in e2e/compose.yaml), the template of
# the second stub and definition checks every two seconds, only here.
mkdir -p e2e/.generated
for section in '^    upstream:$' '^  webhooks:$' '^  mcp-gateway:$'; do
  grep -q "$section" fundus.config.yaml || {
    echo "fundus.config.yaml has no section matching $section." >&2
    exit 1
  }
done
sed -e 's/^    upstream:$/    upstream:\
      allowHttp: true/' -e 's/^  webhooks:$/  webhooks:\
    allowHttp: true\
    allowedPrivateAddresses:\
      - 10.89.252.10/' -e 's|^  mcp-gateway:$|  mcp-gateway:\
    templates:\
      files: [/etc/fundus/templates/stub-desk.json]\
    definitionChecks:\
      interval: 2s\
      poll: 1s|' fundus.config.yaml > e2e/.generated/fundus.config.yaml

[ -e .env ] || ./generate-env.sh
if [ -z "${E2E_KEEP_RUNNING:-}" ]; then
  docker compose down -v --remove-orphans
  docker compose up -d "$@"
fi
./check-health.sh
case "${E2E_SUITE:-sign-in}" in
  sign-in)
    pnpm --filter @funduslabs/mcp-gateway-e2e test:e2e --profile "${E2E_PROFILE:-default}"
    ;;
  first-run)
    MCP_SERVER_URL=http://mcp-stub:4000/mcp \
      WEBHOOK_URL=http://webhook-receiver:4100/webhook \
      WEBHOOK_INBOX_URL="http://127.0.0.1:${WEBHOOK_RECEIVER_PORT:-4100}/deliveries" \
      MAILPIT_URL="http://127.0.0.1:${MAILPIT_PORT:-8025}" \
      FUNDUS_CONNECT_TO=fundus.localhost:3000:127.0.0.1:3000 \
      FUNDUS_PSQL="docker compose exec -T postgres psql -U postgres -d fundus" \
      ./first-run.sh
    ;;
  *)
    echo "E2E_SUITE is sign-in or first-run." >&2
    exit 1
    ;;
esac
