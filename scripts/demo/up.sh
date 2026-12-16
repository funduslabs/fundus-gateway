#!/bin/sh
# Starts the local demo (.docs/demo.md): the open-source bundle of deploy/ with one
# platform and one gateway replica, the demo's stub MCP servers, an OAuth
# target and a webhook receiver, as the Compose project
# `fundus-mcp-gateway-demo`, then fills a fresh installation once through
# the APIs (seed.ts) and prints where everything is. Run it as `pnpm demo:up`
# from the repository's root.
#
#   pnpm demo:up          build the gateway image of this checkout's commit (once; --build rebuilds it)
#   DEMO_GATEWAY_IMAGE=ghcr.io/funduslabs/fundus-mcp-gateway:<version> pnpm demo:up
#                         run a published gateway image instead
#
# Needs Docker Engine 28 and Compose 2.20 or later, curl, jq, openssl and Node.js 22.18 or later
# (the seed), and `pnpm install` done: the seed and the stubs import the
# repository's packages. Building the image needs a GitHub token with read:packages:
# NODE_AUTH_TOKEN, or the npm.pkg.github.com token of ~/.npmrc; and a read-only npm token of the
# organisation fundusstack: NPM_READ_TOKEN, or the registry.npmjs.org token of ~/.npmrc.
set -eu

demo=$(cd "$(dirname "$0")" && pwd)
cd "$demo/../../deploy"
export COMPOSE_FILE=compose.yaml:demo/compose.yaml
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-demo
export PLATFORM_REPLICAS=1 MCP_GATEWAY_REPLICAS=1
generated=demo/.generated

for tool in docker curl jq openssl node; do
  command -v "$tool" > /dev/null || {
    echo "The demo needs $tool." >&2
    exit 1
  }
done
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 18) ? 0 : 1)' || {
  echo "The seed needs Node.js 22.18 or later (TypeScript without a build); this is $(node --version)." >&2
  exit 1
}
# The seed and the stubs import the repository's packages by name.
[ -e ../node_modules/@fundusstack/mcp-gateway-upstream ] && [ -e ../node_modules/@fundusstack/mcp-gateway-installation ] || {
  echo "The demo needs the repository's packages: run pnpm install first." >&2
  exit 1
}
# Compose before 2.20 attaches a container to only some of its networks,
# and engines before 28 on Linux let other machines reach ports published on
# 127.0.0.1, such as Mailpit's with the sign-in codes (README.md of the
# bundle, "Start").
compose_version=$(docker compose version --short | sed 's/^v//')
printf '%s\n' "$compose_version" | awk -F. '{ exit !($1 > 2 || ($1 == 2 && $2 >= 20)) }' || {
  echo "The demo needs Docker Compose 2.20 or later; this is $compose_version." >&2
  exit 1
}
engine_version=$(docker version --format '{{.Server.Version}}')
printf '%s\n' "$engine_version" | awk -F. '{ exit !($1 >= 28) }' || {
  echo "The demo needs Docker Engine 28 or later; this is $engine_version." >&2
  exit 1
}
# The gateway reaches the platform at fundus.localhost:3000 inside the bundle.
[ "${FUNDUS_PORT:-3000}" = 3000 ] || {
  echo "The demo runs on port 3000; unset FUNDUS_PORT." >&2
  exit 1
}

mkdir -p "$generated"
# The demo's own secrets, apart from the bundle's .env; exported, so they
# win over a .env of deploy/.
[ -e "$generated/.env" ] || ./generate-env.sh "$generated/.env" > /dev/null
set -a
# shellcheck source=/dev/null # generated above
. "./$generated/.env"
set +a
# A .env from before stored secrets names no master key file: the demo gets its own.
if [ -z "${MCP_GATEWAY_MASTER_KEY_FILE:-}" ]; then
  export MCP_GATEWAY_MASTER_KEY_FILE="$generated/secrets/mcp-gateway-master-key"
  [ -e "$MCP_GATEWAY_MASTER_KEY_FILE" ] || {
    mkdir -p "$generated/secrets"
    chmod 700 "$generated/secrets"
    (umask 022 && openssl rand -base64 32 > "$MCP_GATEWAY_MASTER_KEY_FILE")
  }
fi

# The installation's configuration with what the demo's stubs need, only
# here: plain HTTP and loopback upstreams (the OAuth target is on the
# gateway's loopback), the webhook receiver's address, the demo templates
# and the opt-in ones of .docs/templates, definition checks every 10
# seconds, and request limits one seed from one address does not hit.
# shellcheck disable=SC2016 # ${env:...} is literal text of the file
for line in '^platform:$' '^      secret: ${env:MCP_GATEWAY_PLATFORM_SECRET}$' '^    upstream:$' '^  webhooks:$' '^  mcp-gateway:$'; do
  grep -q "$line" fundus.config.yaml || {
    echo "fundus.config.yaml has no line matching $line." >&2
    exit 1
  }
done
# shellcheck disable=SC2016 # ${env:...} is literal text of the file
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
  # One image per commit, so a newer checkout builds its own.
  commit=$(git rev-parse --short HEAD 2> /dev/null || echo local)
  export FUNDUS_MCP_GATEWAY_IMAGE="fundus-mcp-gateway:demo-$commit"
  if [ "${1:-}" = --build ] || ! docker image inspect "$FUNDUS_MCP_GATEWAY_IMAGE" > /dev/null 2>&1; then
    if [ -z "${NODE_AUTH_TOKEN:-}" ] && [ -r "$HOME/.npmrc" ]; then
      NODE_AUTH_TOKEN=$(sed -n 's|^//npm.pkg.github.com/:_authToken=||p' "$HOME/.npmrc" | head -1)
      export NODE_AUTH_TOKEN
    fi
    [ -n "${NODE_AUTH_TOKEN:-}" ] || {
      echo "Building the gateway image needs NODE_AUTH_TOKEN (a GitHub token with read:packages)." >&2
      exit 1
    }
    if [ -z "${NPM_READ_TOKEN:-}" ] && [ -r "$HOME/.npmrc" ]; then
      NPM_READ_TOKEN=$(sed -n 's|^//registry.npmjs.org/:_authToken=||p' "$HOME/.npmrc" | head -1)
      export NPM_READ_TOKEN
    fi
    [ -n "${NPM_READ_TOKEN:-}" ] || {
      echo "Building the gateway image needs NPM_READ_TOKEN (a read-only npm token of the organisation fundusstack)." >&2
      exit 1
    }
    # Compose builds with Buildx, which it needs in 0.17 or later.
    buildx_version=$(docker buildx version 2> /dev/null | awk '{ print $2 }' | sed 's/^v//')
    printf '%s\n' "${buildx_version:-0}" | awk -F. '{ exit !($1 > 0 || $2 >= 17) }' || {
      echo "Building the gateway image needs Docker Buildx 0.17 or later; this is ${buildx_version:-none}." >&2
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

# Where the seed and you reach the demo, as Compose published it.
mailpit_url="http://$(docker compose port mailpit 8025)"
receiver_url="http://$(docker compose port webhook-receiver 4100)/deliveries"

# The installation says whether it was seeded: no tenant is a fresh one
# (an earlier seed's state is then stale), a tenant without the seed's
# summary is a seed that stopped half-way.
tenants=$(docker compose exec -T postgres psql -U postgres -d fundus -tAc "select count(*) from platform.tenancy_tenant")
if [ "$tenants" = 0 ]; then
  rm -f "$generated/summary.txt" "$generated/seed-state.json"
  echo "Seeding the demo through the APIs"
  INSTALLATION_URL=http://fundus.localhost:3000 INSTALLATION_MAILPIT_URL="$mailpit_url" \
    DEMO_STUB_CONTROL_URL="http://$(docker compose port demo-stubs 4101)" DEMO_WEBHOOK_INBOX_URL="$receiver_url" \
    node "$demo/seed.ts"
elif [ ! -e "$generated/summary.txt" ]; then
  echo "An earlier seed stopped half-way; start over with pnpm demo:reset." >&2
  exit 1
fi

cat << EOF

The demo is running.

  Console           http://fundus.localhost:3000/mcp-gateway
  Mailpit           $mailpit_url   (every sign-in code)
  MCP URLs          http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/sales-assistant
                    http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/service-desk
  Webhook receiver  $receiver_url (since its last start)
  OAuth target      http://127.0.0.1:4202 (stub Jira and Confluence sign-in)

Sign in with an email below; the code arrives in Mailpit.
  owner@example.com          Olivia Owner, every permission
  sam.schneider@example.com  Sam Schneider, gateway administrator (cannot approve)
  maria.keller@example.com   Maria Keller, sales (uses tools)
  jonas.weber@example.com    Jonas Weber, support (uses tools)
  operator@example.com       the installation's operator; authenticator code: pnpm demo:code operator@example.com

$(cat "$generated/summary.txt")

Stop: pnpm demo:down   Start over: pnpm demo:reset   Tour: .docs/demo.md
EOF
