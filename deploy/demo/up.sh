#!/bin/sh
# Starts the local demo (README.md): the open-source bundle with one
# platform and one gateway replica, the demo's stub MCP servers, an OAuth
# target and a webhook receiver, as the Compose project
# `fundus-mcp-gateway-demo`, then fills a fresh installation once through
# the APIs (seed/seed.ts) and prints where everything is.
#
#   demo/up.sh            build the gateway image of this checkout (once; --build rebuilds it)
#   DEMO_GATEWAY_IMAGE=ghcr.io/funduslabs/fundus-mcp-gateway:<version> demo/up.sh
#                         run a published gateway image instead
#
# Needs Docker with Compose, curl, jq, openssl and Node.js 22.18 or later
# (the seed). Building the image needs a GitHub token with read:packages:
# NODE_AUTH_TOKEN, or the npm.pkg.github.com token of ~/.npmrc.
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_FILE=compose.yaml:demo/compose.yaml
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-demo
export PLATFORM_REPLICAS=1 MCP_GATEWAY_REPLICAS=1
generated=demo/.generated

for tool in docker curl jq openssl node; do
  command -v "$tool" > /dev/null || {
    echo "demo/up.sh needs $tool." >&2
    exit 1
  }
done
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 18) ? 0 : 1)' || {
  echo "The seed needs Node.js 22.18 or later (TypeScript without a build); this is $(node --version)." >&2
  exit 1
}
# Compose before 2.20 attaches a container to only some of its networks
# (README.md of the bundle, "Start"): the platform then cannot reach PostgreSQL.
compose_version=$(docker compose version --short | sed 's/^v//')
printf '%s\n' "$compose_version" | awk -F. '{ exit !($1 > 2 || ($1 == 2 && $2 >= 20)) }' || {
  echo "The demo needs Docker Compose 2.20 or later; this is $compose_version." >&2
  exit 1
}

mkdir -p "$generated"
# The demo's own secrets, apart from the bundle's .env; exported, so they
# win over a .env of deploy/.
[ -e "$generated/.env" ] || ./generate-env.sh "$generated/.env" > /dev/null
set -a
. "./$generated/.env"
set +a

# The installation's configuration with what the demo's stubs need, only
# here: plain HTTP and loopback upstreams (the OAuth target is on the
# gateway's loopback), the webhook receiver's address, the demo templates
# and the opt-in ones of docs/templates, definition checks every 10
# seconds, and request limits one seed from one address does not hit.
for line in '^platform:$' '^      secret: ${env:MCP_GATEWAY_PLATFORM_SECRET}$' '^    upstream:$' '^  webhooks:$' '^  mcp-gateway:$'; do
  grep -q "$line" fundus.config.yaml || {
    echo "fundus.config.yaml has no line matching $line." >&2
    exit 1
  }
done
sed -e 's/^platform:$/platform:\
  rateLimits:\
    requestsPerClient: 100000/' \
  -e 's/^      secret: ${env:MCP_GATEWAY_PLATFORM_SECRET}$/&\
      rateLimits:\
        perTenant: 100000\
        perCredential: 100000/' \
  -e 's/^    upstream:$/    upstream:\
      allowHttp: true\
      allowLoopback: true/' \
  -e 's/^  webhooks:$/  webhooks:\
    allowHttp: true\
    allowedPrivateAddresses: [10.89.252.10]/' \
  -e 's|^  mcp-gateway:$|  mcp-gateway:\
    templates:\
      files:\
        - /etc/fundus/templates/atlassian-rovo-demo.json\
        - /etc/fundus/templates/servicenow-demo.json\
        - /etc/fundus/templates/microsoft-365-demo.json\
        - /etc/fundus/opt-in-templates/servicenow.json\
        - /etc/fundus/opt-in-templates/microsoft-365.json\
    definitionChecks:\
      interval: 10s\
      poll: 2s|' \
  fundus.config.yaml > "$generated/fundus.config.yaml"

if [ -n "${DEMO_GATEWAY_IMAGE:-}" ]; then
  export FUNDUS_MCP_GATEWAY_IMAGE="$DEMO_GATEWAY_IMAGE"
  docker image inspect "$DEMO_GATEWAY_IMAGE" > /dev/null 2>&1 || docker compose pull mcp-gateway
  docker compose up -d --no-build
else
  export FUNDUS_MCP_GATEWAY_IMAGE=fundus-mcp-gateway:demo
  if [ "${1:-}" = --build ] || ! docker image inspect "$FUNDUS_MCP_GATEWAY_IMAGE" > /dev/null 2>&1; then
    if [ -z "${NODE_AUTH_TOKEN:-}" ] && [ -r "$HOME/.npmrc" ]; then
      NODE_AUTH_TOKEN=$(sed -n 's|^//npm.pkg.github.com/:_authToken=||p' "$HOME/.npmrc" | head -1)
      export NODE_AUTH_TOKEN
    fi
    [ -n "${NODE_AUTH_TOKEN:-}" ] || {
      echo "Building the gateway image needs NODE_AUTH_TOKEN (a GitHub token with read:packages)." >&2
      exit 1
    }
    docker compose build mcp-gateway
  fi
  docker compose up -d --no-build
fi
# The OAuth target lives in the gateway's network namespace: after the
# gateway was recreated it must follow.
docker compose up -d --no-build --force-recreate oauth-target
./check-health.sh

if [ ! -e "$generated/summary.txt" ]; then
  if [ -e "$generated/seed-state.json" ]; then
    echo "An earlier seed stopped half-way; start over with demo/reset.sh." >&2
    exit 1
  fi
  echo "Seeding the demo through the APIs"
  MAILPIT_PORT="${MAILPIT_PORT:-8025}" node demo/seed/seed.ts
fi

cat << EOF

The demo is running.

  Console           http://fundus.localhost:3000/mcp-gateway
  Mailpit           http://localhost:${MAILPIT_PORT:-8025}   (every sign-in code)
  MCP URLs          http://fundus.localhost:3000/api/mcp-gateway/mcp/sales-assistant
                    http://fundus.localhost:3000/api/mcp-gateway/mcp/service-desk
  Webhook receiver  http://127.0.0.1:${DEMO_WEBHOOK_RECEIVER_PORT:-4100}/deliveries
  OAuth target      http://127.0.0.1:4202 (stub Jira and Confluence sign-in)

Sign in with an email below; the code arrives in Mailpit.
  owner@example.com          Olivia Owner, every permission
  sam.schneider@example.com  Sam Schneider, gateway administrator (cannot approve)
  maria.keller@example.com   Maria Keller, sales (uses tools)
  jonas.weber@example.com    Jonas Weber, support (uses tools)
  operator@example.com       the installation's operator; authenticator code: demo/code.sh operator@example.com

$(cat "$generated/summary.txt")

Stop: demo/down.sh   Start over: demo/reset.sh   Tour: demo/README.md
EOF
