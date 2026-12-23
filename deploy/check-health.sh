#!/bin/sh
# Checks a running bundle (CI runs it after `docker compose up`): every
# platform, gateway and module replica is healthy, and so is the SMTP mail
# service unless it was scaled to 0 for another mail service, the gateway's
# networks hold only what it may reach, no gateway replica reaches the mail
# service or Mailpit (both hold sign-in codes), the platform is ready
# through its gateway and the proxy, serves the tenant's sign-in page (the host page of app-platform)
# and has registered the gateway, the module serves its files over mutual
# TLS to the platform's gateway and refuses a client without a certificate,
# and every gateway replica reaches the platform's JWKS at its internal
# address with its client certificate. Ports and replica counts
# come from the Compose configuration (.env included). The first run up to a
# protected tool call is a separate smoke test.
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
for service in platform mcp-gateway mcp-gateway-module; do
  replicas=$(printf '%s\n' "$config" | jq -r --arg service "$service" '.services[$service].deploy.replicas // 1')
  echo "Waiting for $replicas $service replicas to be healthy"
  retry 180 all_healthy "$service" "$replicas" || {
    echo "Not every $service replica became healthy." >&2
    exit 1
  }
done
# The SMTP mail service, unless the bundle runs without it (`--scale
# smtp-mail=0`, another mail service at MAIL_SERVICE_URL).
mail_replicas=$(docker compose ps --all --quiet smtp-mail | wc -w)
if [ "$mail_replicas" -gt 0 ]; then
  echo "Waiting for $mail_replicas smtp-mail replicas to be healthy"
  retry 120 all_healthy smtp-mail "$mail_replicas" || {
    echo "Not every smtp-mail replica became healthy." >&2
    exit 1
  }
fi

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

# The gateway's networks must not hold the SMTP mail service, Mailpit or
# SpiceDB; the gateway must not be in the platform's network, in those of
# the mail service and Mailpit (`mail`, `smtp`), nor in the one of the
# platform's gateway and Valkey (the cached JWTs). It shares Valkey, but its
# ACL user reaches only keys `mcp-gateway:*`, and Valkey has no user without
# a password.
for network in fundus database gateway; do
  members=" $(docker network inspect --format '{{range .Containers}}{{.Name}} {{end}}' "${project}_$network")"
  case "$members" in
    *smtp-mail* | *mailpit* | *spicedb*)
      echo "${project}_$network holds more than it may: $members" >&2
      exit 1
      ;;
  esac
done
valkey_answer() { docker compose exec -T valkey sh -c "valkey-cli --no-auth-warning $1" 2>&1; }
case "$(valkey_answer 'GET platform-key')" in
  *NOAUTH*) ;;
  *)
    echo "Valkey answers without a password." >&2
    exit 1
    ;;
esac
# shellcheck disable=SC2016 # expanded in the container
case "$(valkey_answer '--user mcp-gateway --pass "$MCP_GATEWAY_VALKEY_PASSWORD" GET platform-key')" in
  *NOPERM*) ;;
  *)
    echo "The gateway's Valkey user reaches keys outside mcp-gateway:*." >&2
    exit 1
    ;;
esac
for network in platform mail smtp exchange; do
  case " $(docker network inspect --format '{{range .Containers}}{{.Name}} {{end}}' "${project}_$network")" in
    *" ${project}-mcp-gateway-"[0-9]*)
      echo "The gateway is in ${project}_$network." >&2
      exit 1
      ;;
  esac
done

# No gateway replica reaches the mail service, wherever MAIL_SERVICE_URL
# points, nor Mailpit: a TCP connection from inside each replica must fail.
# `reaches URL` exits 0 when it connects within 3 seconds.
reaches='const url = new URL(process.argv[1]);
const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
require("node:net").connect({ host: url.hostname, port, timeout: 3000 })
  .on("connect", () => process.exit(0)).on("error", () => process.exit(1)).on("timeout", () => process.exit(1));'
mail_service=$(printf '%s\n' "$config" | jq -r '.services.platform.environment.MAIL_SERVICE_URL')
gateway_replicas=$(docker compose ps --quiet mcp-gateway | wc -l)
index=1
while [ "$index" -le "$gateway_replicas" ]; do
  for target in "$mail_service" http://mailpit:1025 http://mailpit:8025; do
    if docker compose exec -T --index "$index" mcp-gateway node -e "$reaches" "$target"; then
      echo "Gateway replica $index reaches $target, which holds sign-in codes." >&2
      exit 1
    fi
  done
  index=$((index + 1))
done
echo "No gateway replica reaches the mail service or Mailpit."

echo "Waiting for $base/health/ready"
retry 180 curl -sf "$base/health/ready" || { echo "The platform did not become ready." >&2; exit 1; }

# The host page, which app-platform serves to the platform's gateway alone:
# the tenant's sign-in page through the proxy and the
# platform's gateway, with its Content Security Policy and the nonce filled in.
port=${base##*:}
page=$(curl -sf -D - --connect-to "fundus.localhost:$port:${base#http://}" "http://fundus.localhost:$port/sign-in") || {
  echo "No sign-in page at http://fundus.localhost:$port/sign-in." >&2
  exit 1
}
echo "$page" | grep -qi '^content-security-policy: .*nonce-' || { echo "The sign-in page has no Content Security Policy." >&2; exit 1; }
if echo "$page" | grep -q '__FUNDUS_CSP_NONCE__'; then
  echo "The sign-in page still holds the nonce placeholder." >&2
  exit 1
fi
echo "The sign-in page is served through the platform's gateway."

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

# An HTTPS request from inside a gateway replica with its own certificate
# of the internal authority as client certificate (http.tls): `get URL
# [NAME]` prints the body of a 200 and fails on anything else; the server's
# certificate must name NAME (the URL's host when absent).
get='const https = require("node:https"), tls = require("node:tls"), fs = require("node:fs");
const url = new URL(process.argv[1]), name = process.argv[2] ?? url.hostname;
const file = (base) => fs.readFileSync("/run/fundus/tls/" + base);
const checkServerIdentity = (_, certificate) => tls.checkServerIdentity(name, certificate);
https.get(url, { cert: file("tls.crt"), key: file("tls.key"), ca: file("ca.crt"), checkServerIdentity, timeout: 5000 }, (response) => {
  let body = ""; response.on("data", (chunk) => (body += chunk));
  response.on("end", () => { if (response.statusCode !== 200) process.exit(1); process.stdout.write(body); });
}).on("error", () => process.exit(1)).on("timeout", function () { this.destroy(); });'
# The console module, from the platform's gateway (its module proxy) with
# the gateway's certificate, from every module replica at its address in the
# network `host`; and refused to a client without a certificate of the
# internal authority.
for id in $(docker compose ps --quiet mcp-gateway-module); do
  address=$(docker inspect --format "{{(index .NetworkSettings.Networks \"${project}_host\").IPAddress}}" "$id")
  docker compose exec -T gateway node -e "$get" "https://$address:8080/mf-manifest.json" mcp-gateway-module > /dev/null || {
    echo "The platform's gateway does not get the console module from $address over mutual TLS." >&2
    exit 1
  }
done
refused='require("node:https").get("https://127.0.0.1:8080/mf-manifest.json", { rejectUnauthorized: false }, (response) => process.exit(response.statusCode === 403 ? 0 : 1)).on("error", () => process.exit(0));'
docker compose exec -T mcp-gateway-module node -e "$refused" || {
  echo "The console module answers a client without a certificate of the internal authority." >&2
  exit 1
}
echo "The console module is served over mutual TLS to the platform's gateway only."

replicas=$(docker compose ps --quiet mcp-gateway | wc -l)
index=1
while [ "$index" -le "$replicas" ]; do
  run() { docker compose exec -T --index "$index" mcp-gateway "$@"; }
  run node -e "$get" https://platform:3000/api/platform/v1/auth/oauth/jwks > /dev/null || {
    echo "Replica $index does not reach the platform's JWKS at its internal address." >&2
    exit 1
  }
  echo "Replica $index serves $(run node -e "$get" https://127.0.0.1:3000/api/mcp-gateway/v1/version mcp-gateway)"
  index=$((index + 1))
done
