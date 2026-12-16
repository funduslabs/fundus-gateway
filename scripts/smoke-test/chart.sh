#!/bin/sh
# Checks an evaluation install of the chart with fundus-platform (CI runs it
# on kind after scripts/smoke-test/split-horizon-dns.sh and `helm install -f
# deploy/charts/fundus-mcp-gateway/ci/evaluation-values.yaml`): every platform and gateway replica is ready;
# every gateway replica is ready, serves its manifest and console module,
# reaches the platform's JWKS under the base URL's name and serves /metrics;
# only the platform reaches the gateway (NetworkPolicy, where enforced); and
# the platform has registered the gateway. Then the tenant is set up, and
# the gateway's MCP endpoint must answer 401 with its sign-in challenge
# through every platform replica; `helm test` checks the same through the
# Service.
#
# The tenant: when FIRST_RUN_SCRIPT names an executable, it runs with the
# port-forwards open: the scripted first run up to a protected tool call
# (FUN-107), the same as on the compose bundle. It gets FUNDUS_BASE_URL (the
# tenant, http://fundus.localhost:3000), FUNDUS_CONNECT_TO (curl's
# `--connect-to` for that host and port), MAILPIT_URL and OPERATOR_EMAIL,
# and whatever else the caller's environment sets (deploy/first-run.sh reads
# MCP_SERVER_URL, WEBHOOK_URL, FUNDUS_PSQL, …), and exits non-zero on failure. Without it, the operator creates the tenant
# itself if it does not exist yet: sign-in code from Mailpit, an
# authenticator app enrolled with the TOTP secret (RFC 6238).
#
# Arguments: the release name (default `fundus`). KUBECTL_NAMESPACE sets the
# namespace; PLATFORM_PORT (3000), MAILPIT_PORT (8025) and REPLICA_PORT
# (3001, one platform pod at a time) the local ports of the port-forwards.
# Needs kubectl, helm, curl, jq and python3.
set -eu

release=${1:-fundus}
namespace=${KUBECTL_NAMESPACE:-default}
platform="$release-fundus-platform"
gateway="$release-fundus-mcp-gateway"
base="http://fundus.localhost:3000"
operator="operator@example.com"
platform_port=${PLATFORM_PORT:-3000}
mailpit_port=${MAILPIT_PORT:-8025}
replica_port=${REPLICA_PORT:-3001}
mailpit="http://localhost:$mailpit_port"
# The platform answers on its base host only: requests to $base go to the
# port-forward.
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
for deployment in "$platform" "$gateway"; do
  echo "Waiting for every replica of $deployment"
  retry 180 all_ready "$deployment" || {
    echo "Not every replica of $deployment is ready (at least 2 expected)." >&2
    exit 1
  }
done

echo "Waiting for the platform to register the gateway"
registered() {
  [ "$(k exec "$platform-postgresql-0" -- psql -U postgres -d fundus -tAc \
    "select status from platform.registry_product where slug = 'mcp-gateway'")" = available ]
}
retry 150 registered || { echo "The platform did not register the gateway as available." >&2; exit 1; }

# Runs a command in the gateway container of $pod.
run() { k exec "$pod" -c gateway -- "$@"; }
for pod in $(k get pods -l "app.kubernetes.io/instance=$release,app.kubernetes.io/name=fundus-mcp-gateway,app.kubernetes.io/component=gateway" -o name); do
  run wget -q -O /dev/null http://127.0.0.1:3000/health/ready || { echo "$pod is not ready." >&2; exit 1; }
  version=$(run wget -q -O - http://127.0.0.1:3000/.well-known/fundus-manifest | jq -er .version)
  run wget -q -O /dev/null "http://127.0.0.1:3000/module/$version/mf-manifest.json" || {
    echo "$pod does not serve the console module $version." >&2
    exit 1
  }
  jwks() { run wget -q -T 5 -O /dev/null "$base/api/platform/v1/auth/oauth/jwks"; }
  retry 60 jwks || {
    jwks || true
    echo "$pod does not reach the platform's JWKS at $base." >&2
    exit 1
  }
  run wget -q -O /dev/null http://127.0.0.1:9464/metrics || { echo "$pod serves no /metrics." >&2; exit 1; }
  echo "$pod serves $(run wget -q -O - http://127.0.0.1:3000/version)"
done

tmp=$(mktemp -d)
# kubectl itself in the background, so that the trap stops it.
kubectl --namespace "$namespace" port-forward "service/$platform" "$platform_port:3000" > "$tmp/forward.log" 2>&1 &
forwards=$!
kubectl --namespace "$namespace" port-forward "deployment/$platform-mailpit" "$mailpit_port:8025" >> "$tmp/forward.log" 2>&1 &
forwards="$forwards $!"
# shellcheck disable=SC2086
trap 'kill $forwards 2> /dev/null || true; rm -r "$tmp"' EXIT
echo "Waiting for $base/health/ready"
retry 60 fcurl -sf "$base/health/ready" || {
  echo "The platform is not ready at $base." >&2
  cat "$tmp/forward.log" >&2
  exit 1
}
retry 30 curl -sf --max-time 10 "$mailpit/livez" || {
  echo "Mailpit is not reachable at $mailpit." >&2
  cat "$tmp/forward.log" >&2
  exit 1
}

# Only the platform's pods reach the gateway: a probe pod that reaches the
# platform (so its network and DNS work) times out on the gateway where the
# network plugin enforces NetworkPolicy (kind's does). Exit 3: the platform
# was not reached; 4: the gateway was.
probe="$release-smoke-probe"
k delete pod "$probe" --ignore-not-found > /dev/null
k run "$probe" --restart=Never --image=busybox:1.37.0 --command -- sh -c "
  wget -q -T 10 -O /dev/null http://$platform:3000/health/live || exit 3
  if wget -q -T 5 -O /dev/null http://$gateway:3000/health/live; then exit 4; fi" > /dev/null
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
echo "Only the platform reaches the gateway."

# Without a token, through the platform: 401 with the challenge that leads
# MCP clients to the protected resource metadata (RFC 9728). The platform
# answers 404 until the tenant exists (single mode: one tenant).
resource="$base/api/mcp-gateway/v1/mcp/smoke"
# The status of an MCP request without a token, through the port-forward on
# port $1 ($platform_port by default); its headers in $tmp/mcp.
mcp_status() {
  curl --max-time 30 --connect-to "fundus.localhost:3000:127.0.0.1:${1:-$platform_port}" \
    -s -o /dev/null -D "$tmp/mcp" -w '%{http_code}' -X POST -H "content-type: application/json" \
    -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' "$resource"
}
challenged() {
  [ "$(mcp_status "$@")" = 401 ] &&
    grep -qi "^www-authenticate: Bearer .*resource_metadata=\"$base/.well-known/oauth-protected-resource/api/mcp-gateway/v1/mcp/smoke\"" "$tmp/mcp"
}

if [ -n "${FIRST_RUN_SCRIPT:-}" ]; then
  echo "Running $FIRST_RUN_SCRIPT"
  FUNDUS_BASE_URL=$base FUNDUS_CONNECT_TO=$connect_to MAILPIT_URL=$mailpit OPERATOR_EMAIL=$operator "$FIRST_RUN_SCRIPT"
elif [ "$(mcp_status)" = 404 ]; then
  echo "Creating the tenant as $operator"
  api="$base/api/platform/v1"
  jsonapi="content-type: application/vnd.api+json"
  # The platform's cookies are Secure, which curl does not keep from http
  # but on `localhost`: they are kept and sent by hand.
  touch "$tmp/cookies"
  operator_post() {
    status=$(fcurl -s -o "$tmp/body" -D "$tmp/headers" -w '%{http_code}' -H "$jsonapi" \
      -H "cookie: $(paste -sd ';' "$tmp/cookies")" "$api/$1" -d "$2")
    sed -n 's/^[Ss]et-[Cc]ookie: *\([^;]*\).*/\1/p' "$tmp/headers" | while IFS= read -r cookie; do
      grep -v "^${cookie%%=*}=" "$tmp/cookies" > "$tmp/kept" || true
      { cat "$tmp/kept"; echo "$cookie"; } > "$tmp/cookies"
    done
    case "$status" in
      2??) cat "$tmp/body" ;;
      *) echo "POST $1 answered $status: $(cat "$tmp/body")" >&2 && return 1 ;;
    esac
  }
  codes() {
    curl -sf --max-time 10 "$mailpit/api/v1/search?query=to:$operator%20subject:%22Your%20sign-in%20code%22" | jq -r .messages_count
  }
  before=$(codes)
  sign_in=$(operator_post auth/sign-ins \
    "{\"data\":{\"type\":\"sign-ins\",\"attributes\":{\"email\":\"$operator\",\"principalType\":\"operator\"}}}" |
    jq -er .data.id)
  has_new_code() { [ "$(codes)" -gt "$before" ]; }
  retry 30 has_new_code || { echo "No sign-in code arrived in Mailpit." >&2; exit 1; }
  message=$(curl -sf --max-time 10 "$mailpit/api/v1/search?query=to:$operator%20subject:%22Your%20sign-in%20code%22&limit=1" | jq -er '.messages[0].ID')
  code=$(curl -sf --max-time 10 "$mailpit/api/v1/message/$message" | jq -r .Text | grep -oE '[0-9]{6}' | head -1)
  operator_post "auth/sign-ins/$sign_in/verify-email-code" \
    "{\"data\":{\"type\":\"sign-in-codes\",\"attributes\":{\"code\":\"$code\"}}}" > /dev/null
  # Operators enrol an authenticator app at their first sign-in; its codes
  # are computed from the secret of the otpauth:// URI (RFC 6238).
  otpauth=$(operator_post "auth/sign-ins/$sign_in/enroll-mfa" '{"data":{"type":"mfa-factors","attributes":{"name":"Smoke test"}}}' |
    jq -er .meta.secret)
  totp=$(python3 -c '
import base64, hashlib, hmac, struct, sys, time, urllib.parse
uri = urllib.parse.urlparse(sys.argv[1])
secret = urllib.parse.parse_qs(uri.query)["secret"][0] if uri.scheme == "otpauth" else sys.argv[1]
key = base64.b32decode(secret.upper() + "=" * (-len(secret) % 8))
digest = hmac.new(key, struct.pack(">Q", int(time.time()) // 30), hashlib.sha1).digest()
offset = digest[-1] & 15
print("%06d" % ((struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF) % 1000000))
' "$otpauth")
  operator_post "auth/sign-ins/$sign_in/verify-mfa" "{\"data\":{\"type\":\"mfa-codes\",\"attributes\":{\"code\":\"$totp\"}}}" > /dev/null
  operator_post tenants \
    '{"data":{"type":"tenants","attributes":{"name":"Smoke test","slug":"smoke","ownerEmail":"owner@example.com"}}}' > /dev/null
fi

# Every platform replica reads the manifests on its own, at start and every
# durations.manifestRefresh (1m), and the challenge comes from the manifest
# it read: one that last read them before the gateway was up answers 401
# without the challenge until its next reading, although the registry
# already says available. Each replica is asked directly, as `helm test`
# reaches any of them through the Service.
for pod in $(k get pods -l "app.kubernetes.io/instance=$release,app.kubernetes.io/name=fundus-platform,app.kubernetes.io/component=platform" -o name); do
  kubectl --namespace "$namespace" port-forward "$pod" "$replica_port:3000" >> "$tmp/forward.log" 2>&1 &
  replica=$!
  forwards="$forwards $replica"
  retry 90 challenged "$replica_port" || {
    echo "The MCP endpoint without a token answered $(mcp_status "$replica_port") on $pod:" >&2
    cat "$tmp/mcp" "$tmp/forward.log" >&2
    exit 1
  }
  kill "$replica"
  wait "$replica" 2> /dev/null || true
  echo "$pod answers the MCP endpoint with 401 and its sign-in challenge."
done
helm test "$release" --namespace "$namespace"
