#!/bin/sh
# The smoke test of the Compose bundle of deploy/ (README.md, "First run"):
# writes the installation's configuration with `webhooks.isHttpAllowed` for the
# webhook receiver and an authority with the certificate of the target
# systems, starts the bundle with both (compose.yaml next to this script)
# from empty volumes unless `SMOKE_KEEP_RUNNING` names a running one, waits
# until it is healthy and runs the scripted first run (deploy/first-run.sh):
# from the owner's invitation of the first start to tools called through the
# platform's gateway and the events at the tenant's webhook. The MCP gateway
# has no route outside its networks: it reaches the targets only through the
# way out, which presents the tenant's client certificate to the server that
# demands one and calls the server people connect to with OAuth. `--no-build`
# and other arguments go to `docker compose up`.
set -eu

smoke=$(cd "$(dirname "$0")" && pwd)
cd "$smoke/../../deploy"
export COMPOSE_FILE=compose.yaml:../scripts/smoke-test/compose.yaml
# Always a project of its own, whatever the shell sets: it deletes its
# volumes, which must never be those of the bundle you run.
export COMPOSE_PROJECT_NAME=fundus-mcp-gateway-smoke-test

# The bundle's configuration, with plain HTTP allowed for the webhook
# receiver, only here.
mkdir -p "$smoke/.generated/authority" "$smoke/.generated/targets"
grep -q '^platform:$' fundus.config.yaml || {
  echo "fundus.config.yaml has no section platform." >&2
  exit 1
}
sed -e 's/^platform:$/platform:\
  webhooks:\
    isHttpAllowed: true/' fundus.config.yaml > "$smoke/.generated/fundus.config.yaml"

# The smoke test's own authority, which the platform's gateway trusts as a
# public one, and the certificate of the targets.
generated="$smoke/.generated"
# New for every run that starts the bundle, so they never run out.
if [ -z "${SMOKE_KEEP_RUNNING:-}" ] || [ ! -e "$generated/targets/tls.crt" ]; then
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 2 -subj "/CN=Smoke test authority" \
    -keyout "$generated/authority/ca.key" -out "$generated/authority/ca.crt" 2> /dev/null
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj "/CN=targets" \
    -keyout "$generated/targets/tls.key" -out "$generated/targets/tls.csr" 2> /dev/null
  printf 'subjectAltName=DNS:targets\nextendedKeyUsage=serverAuth\n' > "$generated/targets/extensions"
  openssl x509 -req -in "$generated/targets/tls.csr" -CA "$generated/authority/ca.crt" \
    -CAkey "$generated/authority/ca.key" -CAcreateserial -days 2 -extfile "$generated/targets/extensions" \
    -out "$generated/targets/tls.crt" 2> /dev/null
  # Read by the targets' user `node`.
  chmod 644 "$generated/targets/tls.key"
fi

[ -e .env ] || ./generate-env.sh
if [ -z "${SMOKE_KEEP_RUNNING:-}" ]; then
  docker compose down -v --remove-orphans
  docker compose up -d "$@"
fi
./check-health.sh
MCP_SERVER_URL=https://targets:4445/mcp \
  OAUTH_SERVER_URL=https://targets:4444/mcp \
  REFUSED_SERVER_URLS="https://platform:3000/mcp https://169.254.169.254/mcp https://127.0.0.1:3000/mcp" \
  OAUTH_BROWSER_URL="http://127.0.0.1:${TARGETS_CONTROL_PORT:-4101}/browse" \
  WEBHOOK_URL=http://webhook-receiver:4100/webhook \
  WEBHOOK_INBOX_URL="http://127.0.0.1:${WEBHOOK_RECEIVER_PORT:-4100}/deliveries" \
  MAILPIT_URL="http://127.0.0.1:${MAILPIT_PORT:-8025}" \
  FUNDUS_CONNECT_TO=fundus.localhost:3000:127.0.0.1:3000 \
  FUNDUS_PSQL="docker compose exec -T postgres psql -U postgres -d fundus" \
  ./first-run.sh

# The server that demands a client certificate got the tenant's, through the
# way out: the MCP gateway holds none of its own for tenants.
certificates=$(curl -q -sf --max-time 10 "http://127.0.0.1:${TARGETS_CONTROL_PORT:-4101}/client-certificates")
printf '%s' "$certificates" | jq -e 'length > 0 and all(.subject | startswith("tenant "))' > /dev/null || {
  echo "The server that demands a client certificate got no tenant's certificate: $certificates" >&2
  exit 1
}
echo "The server that demands a client certificate got the tenant's: $(printf '%s' "$certificates" | jq -c 'unique')"
