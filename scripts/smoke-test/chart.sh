#!/bin/sh
# Checks an evaluation install of the umbrella chart fundus-mcp-gateway (CI
# runs it on kind after `helm install -f
# deploy/charts/fundus-mcp-gateway/ci/evaluation-values.yaml`): every replica
# of the platform, its gateway, its host app, its SMTP mail service, the MCP
# gateway and its module is ready; no MCP gateway replica reaches the SMTP
# mail service or Mailpit, which hold sign-in codes (NetworkPolicy); the gateway's ACL user in the platform's bundled Valkey reaches
# only keys `mcp-gateway:*`, and Valkey refuses a client without a user; the
# tenant's sign-in page (the host page of app-platform) is
# served through the platform's gateway; every module replica serves the
# console module over mutual TLS to the platform's gateway and refuses a
# client without a certificate; every MCP gateway replica reaches the
# platform's JWKS at its internal address with its client certificate and
# serves /metrics; only
# the platform and its gateway reach the MCP gateway (NetworkPolicy, where
# enforced); and the platform has registered the gateway. The gateway's MCP
# endpoint must answer 401 with its sign-in challenge through the platform's
# gateway, again and again, as each platform replica reads the manifests on
# its own; `helm test` checks the platform's gateway and the MCP gateway's
# Service.
#
# The tenant is the one of the platform's `setup`, created at its first
# start. When FIRST_RUN_SCRIPT names an executable, it runs with the
# port-forwards open: the scripted first run up to a protected tool call
# (FUN-107), the same as on the compose bundle. It gets FUNDUS_BASE_URL (the
# tenant, http://fundus.localhost:3000), FUNDUS_CONNECT_TO (curl's
# `--connect-to` for that host and port) and MAILPIT_URL, and whatever else
# the caller's environment sets (deploy/first-run.sh reads MCP_SERVER_URL,
# WEBHOOK_URL, FUNDUS_PSQL, …), and exits non-zero on failure.
#
# Arguments: the release name (default `fundus`). KUBECTL_NAMESPACE sets the
# namespace; PLATFORM_PORT (3000) and MAILPIT_PORT (8025) the local ports of
# the port-forwards. Needs kubectl, helm, curl, jq and python3.
set -eu

release=${1:-fundus}
namespace=${KUBECTL_NAMESPACE:-default}
# The platform chart's shared resources (the bundled services) and its deployables.
shared="$release-fundus-platform"
platform="$release-service-platform"
platform_gateway="$release-service-gateway"
host_app="$release-app-platform"
gateway="$release-service-mcp-gateway"
module="$release-module-mcp-gateway"
mail_service="$release-service-smtp-mail"
base="http://fundus.localhost:3000"
platform_port=${PLATFORM_PORT:-3000}
mailpit_port=${MAILPIT_PORT:-8025}
mailpit="http://localhost:$mailpit_port"
# The tenant answers on its address only: requests to $base go to the
# port-forward of the platform's gateway.
connect_to="fundus.localhost:3000:127.0.0.1:$platform_port"
fcurl() { curl --max-time 30 --connect-to "$connect_to" "$@"; }
k() { kubectl --namespace "$namespace" "$@"; }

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

# At least two replicas, and all of them ready.
all_ready() {
  replicas=$(k get deployment "$1" -o jsonpath='{.spec.replicas}')
  ready=$(k get deployment "$1" -o jsonpath='{.status.readyReplicas}')
  [ "$replicas" -ge 2 ] && [ "${ready:-0}" = "$replicas" ]
}
# The SMTP mail service only where it is installed (`service-smtp-mail.enabled`).
mail_deployment=$(k get deployment "$mail_service" -o name 2> /dev/null || true)
for deployment in "$platform" "$platform_gateway" "$host_app" ${mail_deployment:+"$mail_service"} "$gateway" "$module"; do
  echo "Waiting for every replica of $deployment"
  retry 180 all_ready "$deployment" || {
    echo "Not every replica of $deployment is ready (at least 2 expected)." >&2
    exit 1
  }
done

echo "Waiting for the platform to register the gateway"
registered() {
  [ "$(k exec "$shared-postgresql-0" -- psql -U postgres -d fundus -tAc \
    "select status from platform.registry_product where slug = 'mcp-gateway'")" = available ]
}
retry 150 registered || { echo "The platform did not register the gateway as available." >&2; exit 1; }

# Runs a command in the gateway container of $pod.
run() { k exec "$pod" -c gateway -- "$@"; }
# An HTTPS request from inside a gateway replica with its certificate of the
# internal authority as client certificate (tls.enabled): `get URL [NAME]`
# prints the body of a 200 and fails on anything else; the server's
# certificate must name NAME (the URL's host when absent).
get='const https = require("node:https"), tls = require("node:tls"), fs = require("node:fs");
const url = new URL(process.argv[1]), name = process.argv[2] ?? url.hostname;
const file = (base) => fs.readFileSync("/etc/fundus-tls/" + base);
const checkServerIdentity = (_, certificate) => tls.checkServerIdentity(name, certificate);
https.get(url, { cert: file("tls.crt"), key: file("tls.key"), ca: file("ca.crt"), checkServerIdentity, timeout: 5000 }, (response) => {
  let body = ""; response.on("data", (chunk) => (body += chunk));
  response.on("end", () => { if (response.statusCode !== 200) process.exit(1); process.stdout.write(body); });
}).on("error", () => process.exit(1)).on("timeout", function () { this.destroy(); });'
# The console module, from a pod of the platform's gateway (its module
# proxy) with its certificate, from every module replica at its pod address;
# and refused to a client without a certificate of the internal authority.
proxy_pod=$(k get pods -l "app.kubernetes.io/instance=$release,app.kubernetes.io/name=service-gateway" --field-selector=status.phase=Running -o name | head -1)
for address in $(k get pods -l "app.kubernetes.io/instance=$release,app.kubernetes.io/name=module-mcp-gateway" --field-selector=status.phase=Running -o jsonpath='{.items[*].status.podIP}'); do
  k exec "$proxy_pod" -c gateway -- node -e "$get" "https://$address:8080/mf-manifest.json" "$module" > /dev/null || {
    echo "The platform's gateway does not get the console module from $address over mutual TLS." >&2
    exit 1
  }
done
module_pod=$(k get pods -l "app.kubernetes.io/instance=$release,app.kubernetes.io/name=module-mcp-gateway" --field-selector=status.phase=Running -o name | head -1)
refused='require("node:https").get("https://127.0.0.1:8080/mf-manifest.json", { rejectUnauthorized: false }, (response) => process.exit(response.statusCode === 403 ? 0 : 1)).on("error", () => process.exit(0));'
k exec "$module_pod" -c module -- node -e "$refused" || {
  echo "The console module answers a client without a certificate of the internal authority." >&2
  exit 1
}
echo "The console module is served over mutual TLS to the platform's gateway only."
# Running pods only: those of a replaced ReplicaSet may still be listed.
for pod in $(k get pods -l "app.kubernetes.io/instance=$release,app.kubernetes.io/name=service-mcp-gateway,app.kubernetes.io/component=gateway" --field-selector=status.phase=Running -o name); do
  jwks() { run node -e "$get" "https://$platform:3000/api/platform/v1/auth/oauth/jwks" > /dev/null; }
  retry 60 jwks || {
    echo "$pod does not reach the platform's JWKS at its internal address." >&2
    exit 1
  }
  run wget -q -O /dev/null http://127.0.0.1:9464/metrics || { echo "$pod serves no /metrics." >&2; exit 1; }
  echo "$pod serves $(run node -e "$get" https://127.0.0.1:3000/api/mcp-gateway/v1/version "$gateway")"
done

# No MCP gateway replica reaches the SMTP mail service or Mailpit: only the
# platform's pods reach the one, only the mail service the other
# (NetworkPolicy, enforced by kind's network plugin). `reaches URL` exits 0
# when a TCP connection succeeds within 3 seconds.
reaches='const url = new URL(process.argv[1]);
require("node:net").connect({ host: url.hostname, port: Number(url.port), timeout: 3000 })
  .on("connect", () => process.exit(0)).on("error", () => process.exit(1)).on("timeout", () => process.exit(1));'
for pod in $(k get pods -l "app.kubernetes.io/instance=$release,app.kubernetes.io/name=service-mcp-gateway,app.kubernetes.io/component=gateway" --field-selector=status.phase=Running -o name); do
  for target in "http://$mail_service:3000" "http://$shared-mailpit:1025" "http://$shared-mailpit:8025"; do
    if run node -e "$reaches" "$target"; then
      echo "$pod reaches $target, which holds sign-in codes." >&2
      exit 1
    fi
  done
done
echo "No MCP gateway replica reaches the SMTP mail service or Mailpit."

# The gateway shares the platform's bundled Valkey as the ACL user
# `mcp-gateway`, which reaches only keys `mcp-gateway:*`; Valkey has no user
# without a password.
valkey_answer() {
  k exec "deployment/$shared-valkey" -- sh -c "valkey-cli --no-auth-warning $1" 2>&1
}
valkey_password=$(k get secret "$release-fundus-mcp-gateway-secrets" -o jsonpath='{.data.valkey-password}' | base64 -d)
case "$(valkey_answer 'GET platform-key')" in
  *NOAUTH*) ;;
  *) echo "Valkey answers without a password." >&2 && exit 1 ;;
esac
case "$(valkey_answer "--user mcp-gateway --pass '$valkey_password' GET platform-key")" in
  *NOPERM*) ;;
  *) echo "The gateway's Valkey user reaches keys outside mcp-gateway:*." >&2 && exit 1 ;;
esac
case "$(valkey_answer "--user mcp-gateway --pass '$valkey_password' GET mcp-gateway:smoke")" in
  *NOPERM* | *NOAUTH* | *WRONGPASS*) echo "The gateway's Valkey user cannot read its own keys." >&2 && exit 1 ;;
  *) ;;
esac
echo "The gateway reaches only its own keys in the shared Valkey."

tmp=$(mktemp -d)
# kubectl itself in the background, so that the trap stops it.
kubectl --namespace "$namespace" port-forward "service/$platform_gateway" "$platform_port:3000" > "$tmp/forward.log" 2>&1 &
forwards=$!
kubectl --namespace "$namespace" port-forward "deployment/$shared-mailpit" "$mailpit_port:8025" >> "$tmp/forward.log" 2>&1 &
forwards="$forwards $!"
# shellcheck disable=SC2086
trap 'kill $forwards 2> /dev/null || true; rm -r "$tmp"' EXIT
echo "Waiting for $base/health/ready"
retry 60 fcurl -sf "$base/health/ready" || {
  echo "The platform is not ready at $base." >&2
  cat "$tmp/forward.log" >&2
  exit 1
}
# The host page, which service-platform serves from the build an init
# container copied from the image of app-platform: the tenant's sign-in page
# with its Content Security Policy and the nonce filled in.
page=$(fcurl -sf -D - "$base/sign-in") || { echo "No sign-in page at $base/sign-in." >&2; exit 1; }
echo "$page" | grep -qi '^content-security-policy: .*nonce-' || { echo "The sign-in page has no Content Security Policy." >&2; exit 1; }
if echo "$page" | grep -q '__FUNDUS_CSP_NONCE__'; then
  echo "The sign-in page still holds the nonce placeholder." >&2
  exit 1
fi
echo "The sign-in page is served through the platform's gateway."
retry 30 curl -sf --max-time 10 "$mailpit/livez" || {
  echo "Mailpit is not reachable at $mailpit." >&2
  cat "$tmp/forward.log" >&2
  exit 1
}

# Only the pods of the platform and its gateway reach the MCP gateway: a
# probe pod of the installation (`app.kubernetes.io/part-of: fundus`, which
# the platform's NetworkPolicy lets in) that reaches the platform's health
# check (so its network and DNS work) times out on the MCP gateway where the
# network plugin enforces NetworkPolicy (kind's does). Exit 3: the platform
# was not reached; 4: the gateway was.
probe="$release-smoke-probe"
k delete pod "$probe" --ignore-not-found > /dev/null
k run "$probe" --restart=Never --image=busybox:1.37.0 --labels=app.kubernetes.io/part-of=fundus --command -- sh -c "
  wget -q -T 10 --no-check-certificate -O /dev/null https://$platform:3000/api/platform/v1/health/live || exit 3
  if wget -q -T 5 --no-check-certificate -O /dev/null https://$gateway:3000/api/mcp-gateway/v1/health/live; then exit 4; fi" > /dev/null
probe_done() { k get pod "$probe" -o jsonpath='{.status.phase}' | grep -qE '^(Succeeded|Failed)$'; }
retry 120 probe_done || { echo "The probe pod did not finish." >&2; k describe pod "$probe" >&2; exit 1; }
outcome=$(k get pod "$probe" -o jsonpath='{.status.containerStatuses[0].state.terminated.exitCode}')
k delete pod "$probe" --wait=false > /dev/null
case "$outcome" in
  0) ;;
  3) echo "The probe pod did not reach the platform; the NetworkPolicy check proves nothing." >&2 && exit 1 ;;
  4) echo "A pod that is not the platform reached the gateway." >&2 && exit 1 ;;
  *) echo "The probe pod failed ($outcome)." >&2 && exit 1 ;;
esac
echo "Only the platform and its gateway reach the MCP gateway."

# Without a token, through the platform's gateway: 401 with the challenge
# that leads MCP clients to the protected resource metadata (RFC 9728).
resource="$base/api/mcp-gateway/v1/mcp/smoke"
# The status of an MCP request without a token, through the port-forward;
# its headers in $tmp/mcp.
mcp_status() {
  curl --max-time 30 --connect-to "$connect_to" \
    -s -o /dev/null -D "$tmp/mcp" -w '%{http_code}' -X POST -H "content-type: application/json" \
    -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' "$resource"
}
challenged() {
  [ "$(mcp_status)" = 401 ] &&
    grep -qi "^www-authenticate: Bearer .*resource_metadata=\"$base/.well-known/oauth-protected-resource/api/mcp-gateway/v1/mcp/smoke\"" "$tmp/mcp"
}

# Every platform replica reads the manifests on its own, at start and every
# durations.manifestRefresh (1m), and the challenge comes from the manifest
# the replica that admits the request read: one that last read them before
# the gateway was up answers 401 without the challenge until its next
# reading, although the registry already says available. The platform's
# gateway spreads the requests over the replicas, so the challenge must
# come back ten times in a row.
in_a_row=0
seconds=150
while [ "$in_a_row" -lt 10 ]; do
  if challenged; then in_a_row=$((in_a_row + 1)); else in_a_row=0; fi
  seconds=$((seconds - 1))
  [ "$seconds" -gt 0 ] || {
    echo "The MCP endpoint without a token answered $(mcp_status) through the platform's gateway:" >&2
    cat "$tmp/mcp" "$tmp/forward.log" >&2
    exit 1
  }
  [ "$in_a_row" -gt 0 ] || sleep 1
done
echo "The MCP endpoint answers 401 with its sign-in challenge through the platform's gateway."

if [ -n "${FIRST_RUN_SCRIPT:-}" ]; then
  echo "Running $FIRST_RUN_SCRIPT"
  FUNDUS_BASE_URL=$base FUNDUS_CONNECT_TO=$connect_to MAILPIT_URL=$mailpit "$FIRST_RUN_SCRIPT"
fi
helm test "$release" --namespace "$namespace"
