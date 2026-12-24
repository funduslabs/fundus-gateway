#!/bin/sh
# The first run of a fresh installation, from the owner's invitation to the
# first protected tool call (README.md, "First run"; FUN-107). Each step is
# an API call the console makes, so the script is the guide:
#
#  1. The platform's first start created the one tenant of `setup` and
#     invited its owner by mail; the owner accepts the invitation. Every
#     installed product, the MCP Gateway among them, is enabled for the
#     tenant. If WEBHOOK_URL is set, the owner subscribes the tenant's
#     webhook to `mcp-gateway.*`. The owner role holds every permission:
#     `mcp-gateway.use` and the console permissions.
#  2. The gateway provisioned itself when the platform enabled it for the
#     tenant. The owner registers the MCP server at
#     MCP_SERVER_URL (approved on registration: the owner holds
#     `mcp-gateway.approve_servers`), bundles its tool in a virtual server
#     and grants that tool to themself. If OAUTH_SERVER_URL is set, the
#     owner also registers that server with `oauth_per_person`, connects
#     their account at its authorization server, approves the server and
#     bundles and grants its tool as well.
#  3. An MCP client signs the owner in with OAuth and PKCE (a new browser,
#     code from Mailpit, consent), lists the tools and calls each tool
#     through the platform's gateway.
#  4. The call has its audit record, read through the audit API and, with
#     FUNDUS_PSQL, in the database. A call is no event: only changes of
#     state reach the webhook receiver, signed, among them the virtual
#     server's `mcp-gateway.virtual_server.created`.
#
# Run it once, on a fresh installation: it accepts the owner's invitation of
# the first start.
#
# Environment:
#   FUNDUS_BASE_URL    the tenant (default http://fundus.localhost:3000)
#   FUNDUS_CONNECT_TO  curl's --connect-to for that host and port (optional)
#   MAILPIT_URL        Mailpit (default http://localhost:8025)
#   OWNER_EMAIL        the tenant's owner, `setup.ownerEmail` (default owner@example.com)
#   MCP_SERVER_URL     the MCP server, as the gateway reaches it (required)
#   MCP_TOOL           the tool to call (default: the server's first tool)
#   OAUTH_SERVER_URL   an MCP server people connect their accounts to with OAuth,
#                      as the gateway reaches it (optional)
#   OAUTH_BROWSER_URL  opens a URL as the person's browser at that server's
#                      authorization server: `GET ?url=<url>` answers
#                      `{ status, location }` without following a redirect
#                      (scripts/smoke-test/serveTargets.ts; needed with OAUTH_SERVER_URL)
#   REFUSED_SERVER_URLS  MCP server URLs the installation must refuse to call,
#                      space-separated, e.g. one inside its own network (optional)
#   WEBHOOK_URL        the webhook receiver, as the platform's way out reaches it (optional)
#   WEBHOOK_INBOX_URL  where this script reads the deliveries the receiver got
#                      (`GET` answers them as JSON, scripts/smoke-test/serveWebhookReceiver.ts)
#   FUNDUS_PSQL        a psql command on the database `fundus` as a superuser,
#                      e.g. `docker compose exec -T postgres psql -U postgres -d fundus`
#
# Needs curl, jq, openssl and python3; exits non-zero at the first step that fails.
set -eu

base=${FUNDUS_BASE_URL:-http://fundus.localhost:3000}
base=${base%/}
mailpit=${MAILPIT_URL:-http://localhost:8025}
owner=${OWNER_EMAIL:-owner@example.com}
server_url=${MCP_SERVER_URL:?MCP_SERVER_URL names the MCP server to register, as the gateway reaches it.}
oauth_server_url=${OAUTH_SERVER_URL:-}
oauth_browser=${OAUTH_BROWSER_URL:-}
if [ -n "$oauth_server_url" ] && [ -z "$oauth_browser" ]; then
  echo "OAUTH_SERVER_URL needs OAUTH_BROWSER_URL, where the script opens the authorization server." >&2
  exit 1
fi
webhook_url=${WEBHOOK_URL:-}
webhook_inbox=${WEBHOOK_INBOX_URL:-}
if [ -n "$webhook_url" ] && [ -z "$webhook_inbox" ]; then
  echo "WEBHOOK_URL needs WEBHOOK_INBOX_URL, where the script reads the deliveries." >&2
  exit 1
fi

platform="$base/api/platform/v1"
gateway="$base/api/mcp-gateway/v1"
jsonapi="application/vnd.api+json"
protocol="2026-07-28"
redirect_uri="http://127.0.0.1:33418/callback"
tmp=$(mktemp -d)
trap 'rm -r "$tmp"' EXIT

step() { echo "==> $*"; }
fail() {
  echo "$*" >&2
  exit 1
}
fcurl() {
  if [ -n "${FUNDUS_CONNECT_TO:-}" ]; then
    curl -q --max-time 30 --connect-to "$FUNDUS_CONNECT_TO" "$@"
  else
    curl -q --max-time 30 "$@"
  fi
}
# URL-encodes a value.
uri() { jq -rn --arg value "$1" '$value | @uri'; }
# The parameter $2 of the query of URL $1, decoded; empty when absent.
query_param() {
  python3 -c 'import sys, urllib.parse
print(urllib.parse.parse_qs(urllib.parse.urlsplit(sys.argv[1]).query).get(sys.argv[2], [""])[0])' "$1" "$2"
}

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

# call METHOD URL BROWSER [BODY [CONTENT_TYPE]]: one request with the
# cookies of BROWSER (a name; `none` for none). The answer is in
# $tmp/body and $tmp/headers, its status in $status. The platform's
# cookies are Secure, which curl does not keep from http: they are kept
# and sent by hand. A browser sends its page's origin, which the platform's
# gateway requires of every write with a session cookie.
call() {
  method=$1 url=$2 browser=$3
  touch "$tmp/$browser.cookies"
  cookie="cookie: $(paste -sd ';' "$tmp/$browser.cookies")"
  origin="origin: $(printf '%s' "$url" | sed -E 's|^([a-z]+://[^/]+).*|\1|')"
  # `origin:` without a value sends none.
  [ "$browser" != none ] || origin="origin:"
  if [ $# -ge 4 ]; then
    status=$(fcurl -s -o "$tmp/body" -D "$tmp/headers" -w '%{http_code}' -X "$method" \
      -H "accept: $jsonapi, application/json" -H "content-type: ${5:-$jsonapi}" -H "$cookie" -H "$origin" \
      --data-binary "$4" "$url")
  else
    status=$(fcurl -s -o "$tmp/body" -D "$tmp/headers" -w '%{http_code}' -X "$method" \
      -H "accept: $jsonapi, application/json" -H "$cookie" -H "$origin" "$url")
  fi
  if [ "$browser" != none ]; then
    sed -n 's/^[Ss]et-[Cc]ookie: *\([^;]*\).*/\1/p' "$tmp/headers" | tr -d '\r' | while IFS= read -r set_cookie; do
      grep -v "^${set_cookie%%=*}=" "$tmp/$browser.cookies" > "$tmp/kept" || true
      { cat "$tmp/kept"; echo "$set_cookie"; } > "$tmp/$browser.cookies"
    done
  fi
}
# The errors of the last answer, without anything else it holds: answers
# carry codes, tokens and secrets, which must not reach a CI log.
errors() {
  jq -c '[(.errors // [])[] | {status, code, detail, traceId: .meta.traceId}] + [select(.error) | {error, error_description}]' \
    "$tmp/body" 2> /dev/null || echo "(not JSON)"
}
# expect STATUS WHAT: fails unless the last call answered STATUS.
expect() {
  [ "$status" = "$1" ] || fail "$2 answered $status instead of $1: $(errors)"
}
# A URL without its query, which may hold a code or a token.
without_query() { printf '%s\n' "${1%%\?*}"; }
# The OAuth error URL $1 brings back, as ` (error …)`; empty without one. Only
# the error and its description: a code in the same query stays unnamed.
oauth_error() {
  error=$(query_param "$1" error)
  [ -z "$error" ] || printf ' (error %s: %s)' "$error" "$(query_param "$1" error_description)"
}
# The value of response header $1 of the last call.
header() {
  grep -i "^$1:" "$tmp/headers" | tail -1 | sed 's/^[^:]*: *//' | tr -d '\r'
}

# A call of the gateway's API through the platform's gateway. Every platform
# replica registers the gateway on its own, so right after a start one may
# still answer `503` `product_unavailable`; the proxy never reached the
# gateway then, so the call is sent again.
call_gateway() {
  attempts=90
  while :; do
    call "$@"
    if [ "$status" != 503 ] || ! grep -q product_unavailable "$tmp/body"; then return; fi
    attempts=$((attempts - 1))
    [ "$attempts" -gt 0 ] || return 0
    sleep 1
  done
}

# The ids of the mails to $1 whose subject contains $2, one per line;
# fails when Mailpit does not answer.
mail_ids() {
  curl -q -sf --max-time 10 -G "$mailpit/api/v1/search" --data-urlencode "query=to:$1 subject:\"$2\"" \
    --data-urlencode limit=200 > "$tmp/mails" || return 1
  jq -r '.messages[].ID' "$tmp/mails"
}
# seen_mails TO SUBJECT FILE: notes the mails there are before an action.
seen_mails() {
  mail_ids "$1" "$2" > "$3" || fail "Mailpit does not answer at $mailpit."
}
# wait_for_mail TO SUBJECT FILE: the text of a mail to TO whose subject
# contains SUBJECT and whose id FILE does not hold, once it arrives.
wait_for_mail() {
  # shellcheck disable=SC2329 # called by retry
  new_mail() {
    mail_ids "$1" "$2" > "$tmp/ids" || return 1
    grep -vxF -f "$3" "$tmp/ids" | head -1 > "$tmp/new-mail"
    [ -s "$tmp/new-mail" ]
  }
  retry 30 new_mail "$@" || fail "No mail \"$2\" to $1 arrived in Mailpit."
  curl -q -sf --max-time 10 "$mailpit/api/v1/message/$(cat "$tmp/new-mail")" | jq -er .Text
}

# The current code of the authenticator app with the secret of an otpauth:// URI (RFC 6238).
totp() {
  python3 -c '
import base64, hashlib, hmac, struct, sys, time, urllib.parse
uri = urllib.parse.urlparse(sys.argv[1])
secret = urllib.parse.parse_qs(uri.query)["secret"][0] if uri.scheme == "otpauth" else sys.argv[1]
key = base64.b32decode(secret.upper() + "=" * (-len(secret) % 8))
digest = hmac.new(key, struct.pack(">Q", int(time.time()) // 30), hashlib.sha1).digest()
offset = digest[-1] & 15
print("%06d" % ((struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF) % 1000000))
' "$1"
}

# sign_in BROWSER EMAIL: signs EMAIL in, in BROWSER, with
# the code of the mail "Your sign-in code" and, where the tenant requires
# one, an authenticator app enrolled at the first sign-in.
sign_in() {
  attributes=$(jq -cn --arg email "$2" '{email: $email}')
  seen_mails "$2" "Your sign-in code" "$tmp/seen-codes"
  call POST "$platform/auth/sign-ins" "$1" "{\"data\":{\"type\":\"sign-ins\",\"attributes\":$attributes}}"
  expect 201 "Starting the sign-in of $2"
  sign_in_url="$platform/auth/sign-ins/$(jq -er .data.id "$tmp/body")"
  code=$(wait_for_mail "$2" "Your sign-in code" "$tmp/seen-codes" | grep -oE '[0-9]{6}' | head -1)
  [ -n "$code" ] || fail "The sign-in mail to $2 holds no code."
  call POST "$sign_in_url/verify-email-code" "$1" "{\"data\":{\"type\":\"sign-in-codes\",\"attributes\":{\"code\":\"$code\"}}}"
  expect 200 "The email code of $2"
  case "$(jq -r .data.attributes.status "$tmp/body")" in
    mfa_enrollment_required) ;;
    mfa_required) fail "$2 has an authenticator already: first-run.sh runs once, on a fresh installation." ;;
    *) return 0 ;;
  esac
  call POST "$sign_in_url/enroll-mfa" "$1" '{"data":{"type":"mfa-factors","attributes":{"name":"First run"}}}'
  expect 200 "The authenticator enrolment of $2"
  otpauth=$(jq -er .meta.credential "$tmp/body")
  call POST "$sign_in_url/verify-mfa" "$1" "{\"data\":{\"type\":\"mfa-codes\",\"attributes\":{\"code\":\"$(totp "$otpauth")\"}}}"
  expect 200 "The authenticator code of $2"
}

# mcp METHOD PARAMS [TOKEN [TOOL]]: one MCP request over Streamable HTTP
# (MCP 2026-07-28) to $mcp_url; the JSON-RPC response is in $tmp/rpc.
mcp() {
  body=$(printf '%s' "$2" | jq -c --arg method "$1" --arg version "$protocol" '{jsonrpc: "2.0", id: 1, method: $method,
    params: (. + {_meta: {"io.modelcontextprotocol/protocolVersion": $version, "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {name: "fundus-first-run", version: "1.0.0"}}})}')
  method=$1 token=${3:-} name=${4:-}
  set -- -H "accept: application/json, text/event-stream" -H "content-type: application/json" \
    -H "mcp-protocol-version: $protocol" -H "mcp-method: $method"
  if [ -n "$token" ]; then set -- "$@" -H "authorization: Bearer $token"; fi
  if [ -n "$name" ]; then set -- "$@" -H "mcp-name: $name"; fi
  status=$(fcurl -s -o "$tmp/body" -D "$tmp/headers" -w '%{http_code}' -X POST "$@" --data-binary "$body" "$mcp_url")
  # A JSON answer, or the response with id 1 on an event stream.
  case "$(header content-type)" in
    text/event-stream*) sed -n 's/^data: *//p' "$tmp/body" | jq -cs 'map(select(.id == 1)) | last' > "$tmp/rpc" ;;
    *) cp "$tmp/body" "$tmp/rpc" ;;
  esac
}

# 1. The owner accepts the invitation of the first start.
step "The owner $owner accepts the invitation"
: > "$tmp/seen-invitations"
token=$(wait_for_mail "$owner" "invited" "$tmp/seen-invitations" | grep -oE '#token=[A-Za-z0-9_-]+' | head -1)
[ -n "$token" ] || fail "The invitation to $owner holds no token."
call POST "$platform/auth/invitation-acceptances" console \
  "$(jq -cn --arg token "${token#\#token=}" '{data: {type: "invitation-acceptances", attributes: {token: $token, displayName: "Olivia Owner"}}}')"
case "$status" in 2??) ;; *) fail "Accepting the invitation answered $status: $(errors)" ;; esac
call GET "$platform/auth/me" console
expect 200 "The owner's identity"
owner_id=$(jq -er .data.id "$tmp/body")

step "The MCP Gateway is enabled for the tenant"
call GET "$platform/organization/products" console
expect 200 "The products of the tenant"
jq -e '.data | any(.id == "mcp-gateway")' "$tmp/body" > /dev/null || fail "The tenant does not have mcp-gateway."

if [ -n "$webhook_url" ]; then
  step "The owner subscribes the tenant's webhook $webhook_url to mcp-gateway.*"
  call POST "$platform/webhook-subscriptions" console \
    "$(jq -cn --arg url "$webhook_url" '{data: {type: "webhook-subscriptions", attributes: {url: $url, description: "First run", eventTypes: ["mcp-gateway.*"]}}}')"
  expect 201 "Subscribing the webhook"
  webhook_secret=$(jq -er .meta.credential "$tmp/body")
fi

# Every platform replica must have read the gateway's manifest before the
# console and an MCP client use it: its API and its OAuth resources (the
# metadata of the MCP endpoint, which the client's sign-in needs). A replica
# whose first reading came before the gateway was up reads it again within a
# minute. The platform's gateway keeps its connections, so calls one after
# another all reach the same replica. Calls at the same time need a
# connection each, and those spread over the replicas: with 24 of them, two
# replicas are both asked but for a chance of one in millions. curl drops
# the fragment, which only makes it repeat the URL.
step "Waiting until every platform replica serves the gateway"
metadata="$base/.well-known/oauth-protected-resource/api/mcp-gateway/v1/mcp/first-run"
rounds=30
while :; do
  metadata_statuses=$(fcurl -s -Z --parallel-immediate --parallel-max 24 -o /dev/null -w '%{http_code}\n' \
    "$metadata#[1-24]" | sort | uniq -c | awk '{ printf "%s%s times %s", (NR > 1 ? ", " : ""), $1, $2 }') || true
  call GET "$gateway/me" console
  if [ "$status" = 200 ] && [ "$metadata_statuses" = "24 times 200" ]; then break; fi
  rounds=$((rounds - 1))
  [ "$rounds" -gt 0 ] ||
    fail "The gateway did not become usable on every platform replica: $status $(errors), metadata $metadata_statuses"
  # Three seconds keep the calls below the platform's limit of 600 a minute per client.
  sleep 3
done
[ "$(jq -r .data.id "$tmp/body")" = "$owner_id" ] || fail "The gateway sees another caller."
tenant_id=$(jq -er .data.attributes.tenantId "$tmp/body")

# 2. The owner sets the gateway up in the console. The gateway provisioned
# itself when the platform enabled it for the tenant; until that delivery
# has arrived, a registration answers `409` `gateway_not_provisioned`.
step "The owner registers the MCP server $server_url"
seconds=60
while :; do
  call_gateway POST "$gateway/servers" console "$(jq -cn --arg url "$server_url" --arg owner "$owner_id" \
    '{data: {type: "servers", attributes: {name: "First run", url: $url, prefix: "first", owner: {type: "user", id: $owner}, credentialMode: "none"}}}')"
  if [ "$status" != 409 ] || ! grep -q gateway_not_provisioned "$tmp/body"; then break; fi
  seconds=$((seconds - 1))
  [ "$seconds" -gt 0 ] || fail "The gateway did not provision itself for the tenant."
  sleep 1
done
expect 201 "Registering the MCP server"
server_id=$(jq -er .data.id "$tmp/body")
server_status=$(jq -r .data.attributes.status "$tmp/body")
[ "$server_status" = approved ] || fail "The server is $server_status, not approved on registration."

call_gateway GET "$gateway/servers/$server_id/tools" console
expect 200 "The tools of the server"
tool=$(jq -ec --arg name "${MCP_TOOL:-}" \
  '[.data[] | select($name == "" or .attributes.name == $name)][0] // error("no such tool")' "$tmp/body") ||
  fail "The server lists no tool ${MCP_TOOL:-}."
tool_id=$(printf '%s' "$tool" | jq -r .id)
exposed_name=$(printf '%s' "$tool" | jq -r .attributes.exposedName)
echo "    tool $exposed_name ($tool_id)"
tool_ids=$tool_id
exposed_names=$exposed_name

for refused in ${REFUSED_SERVER_URLS:-}; do
  step "Registering the MCP server $refused is refused"
  call_gateway POST "$gateway/servers" console "$(jq -cn --arg url "$refused" --arg owner "$owner_id" \
    '{data: {type: "servers", attributes: {name: "Refused", url: $url, prefix: "refused", owner: {type: "user", id: $owner}, credentialMode: "none"}}}')"
  expect 422 "Registering $refused"
  jq -e '.errors[0].code == "server_url_refused"' "$tmp/body" > /dev/null || fail "Registering $refused answered $(errors)"
done

if [ -n "$oauth_server_url" ]; then
  step "The owner registers the MCP server $oauth_server_url, to which people connect their accounts"
  call_gateway POST "$gateway/servers" console "$(jq -cn --arg url "$oauth_server_url" --arg owner "$owner_id" \
    '{data: {type: "servers", attributes: {name: "First run with OAuth", url: $url, prefix: "connected", owner: {type: "user", id: $owner}, credentialMode: "oauth_per_person"}}}')"
  expect 201 "Registering the MCP server with OAuth per person"
  oauth_server_id=$(jq -er .data.id "$tmp/body")
  next_step=$(jq -r '.data.attributes.status + " " + (.data.attributes.discoveryNextStep // "")' "$tmp/body")
  [ "$next_step" = "discovery_pending connect_account" ] || fail "The server is $next_step, not waiting for a connection."

  step "The owner connects their account at its authorization server"
  call_gateway POST "$gateway/connection-authorizations" console \
    "$(jq -cn --arg server "$oauth_server_id" '{data: {type: "connection-authorizations", attributes: {serverId: $server}}}')"
  expect 201 "Starting the connection"
  authorization_url=$(jq -er .data.attributes.authorizationUrl "$tmp/body")
  browsed=$(curl -q -sf --max-time 30 -G "$oauth_browser" --data-urlencode "url=$authorization_url") ||
    fail "The authorization server cannot be opened."
  callback=$(printf '%s' "$browsed" | jq -er 'select(.status == 302 or .status == 303) | .location') ||
    fail "The authorization server answered $(printf '%s' "$browsed" | jq -c .status) instead of a redirect."
  case "$callback" in "$gateway/connection-authorizations/callback/$oauth_server_id?"*) ;;
    *) fail "The authorization server sent the browser to $(without_query "$callback")." ;;
  esac
  call GET "$callback" console
  case "$status" in 302 | 303) ;; *) fail "The callback answered $status: $(errors)" ;; esac
  # Only ids and codes: the location of the console's "My connections" page.
  case "$(header location)" in *"connected=$oauth_server_id"*) ;; *) fail "The connection failed: $(header location)" ;; esac

  step "The owner approves the server, whose tools were discovered with the connection"
  call_gateway GET "$gateway/approvals?filter%5Bsubject%5D=$oauth_server_id" console
  expect 200 "The approvals of the server"
  approval_id=$(jq -er '.data[0].id' "$tmp/body") || fail "The server waits for no approval."
  call_gateway POST "$gateway/approvals/$approval_id/approve" console '{"meta":{"reason":"First run."}}'
  expect 200 "Approving the server"

  call_gateway GET "$gateway/servers/$oauth_server_id/tools" console
  expect 200 "The tools of the server with OAuth"
  oauth_tool_id=$(jq -er '.data[0].id' "$tmp/body") || fail "The server with OAuth lists no tool."
  oauth_exposed_name=$(jq -er '.data[0].attributes.exposedName' "$tmp/body")
  echo "    tool $oauth_exposed_name ($oauth_tool_id)"
  tool_ids="$tool_ids $oauth_tool_id"
  exposed_names="$exposed_names $oauth_exposed_name"
fi

step "The owner bundles $exposed_names in the virtual server first-run"
# shellcheck disable=SC2086
call_gateway POST "$gateway/virtual-servers" console "$(jq -cn '$ARGS.positional | map({toolId: .}) |
  {data: {type: "virtual-servers", attributes: {name: "First run", slug: "first-run", tools: .}}}' --args $tool_ids)"
expect 201 "Creating the virtual server"
virtual_server_id=$(jq -er .data.id "$tmp/body")

for granted in $tool_ids; do
  step "The owner grants the tool $granted to themself"
  call_gateway POST "$gateway/permissions" console "$(jq -cn --arg owner "$owner_id" --arg tool "$granted" \
    '{data: {type: "permissions", attributes: {access: "tools", subject: {type: "user", id: $owner}}, relationships: {tool: {data: {type: "tools", id: $tool}}}}}')"
  expect 201 "Granting the tool"
done

step "The owner reads the client setup"
call_gateway GET "$gateway/catalog/virtual-servers/$virtual_server_id/client-setup" console
expect 200 "The client setup"
mcp_url=$(jq -er .data.attributes.mcpUrl "$tmp/body")
[ "$mcp_url" = "$base/api/mcp-gateway/v1/mcp/first-run" ] || fail "The client setup names $mcp_url."
echo "    MCP URL $mcp_url"

# 3. An MCP client signs the owner in (OAuth 2.1 with PKCE) and calls the tool.
step "The MCP client finds the authorization server through the 401"
mcp tools/list '{}'
expect 401 "The MCP URL without a token"
metadata_url=$(header www-authenticate | sed -n 's/^Bearer resource_metadata="\([^"]*\)"$/\1/p')
[ "$metadata_url" = "$base/.well-known/oauth-protected-resource/api/mcp-gateway/v1/mcp/first-run" ] ||
  fail "The 401 names the resource metadata $(without_query "$metadata_url"), not that of $mcp_url."
call GET "$metadata_url" none
expect 200 "The resource metadata"
[ "$(jq -r .resource "$tmp/body")" = "$mcp_url" ] || fail "The resource metadata is not that of $mcp_url."
issuer=$(jq -er '.authorization_servers[0]' "$tmp/body")
[ "$issuer" = "$base/" ] || fail "The authorization server is $issuer, not the platform."
call GET "${issuer%/}/.well-known/oauth-authorization-server" none
expect 200 "The authorization server's metadata"
cp "$tmp/body" "$tmp/as"
jq -e '(.code_challenge_methods_supported | index("S256")) and .registration_endpoint' "$tmp/as" > /dev/null ||
  fail "The authorization server offers no registration or PKCE with S256."
# Codes, verifiers and tokens go to the platform only, whatever the metadata says.
jq -e --arg issuer "$issuer" --arg base "$base/" '.issuer == $issuer and
  ([.registration_endpoint, .authorization_endpoint, .token_endpoint] | all(type == "string" and startswith($base)))' \
  "$tmp/as" > /dev/null || fail "The authorization server's metadata names another issuer or origin."

step "The MCP client registers itself"
call POST "$(jq -r .registration_endpoint "$tmp/as")" none "$(jq -cn --arg redirect "$redirect_uri" \
  '{client_name: "First run", redirect_uris: [$redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none"}')" \
  application/json
expect 201 "Registering the MCP client"
client_id=$(jq -er .client_id "$tmp/body")

step "The MCP client sends a new browser to sign in, with PKCE"
verifier=$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n')
challenge=$(printf %s "$verifier" | openssl dgst -sha256 -binary | openssl base64 | tr '+/' '-_' | tr -d '=\n')
state=$(openssl rand -hex 16)
call GET "$(jq -r .authorization_endpoint "$tmp/as")?response_type=code&client_id=$(uri "$client_id")&redirect_uri=$(uri "$redirect_uri")&code_challenge=$challenge&code_challenge_method=S256&state=$state&resource=$(uri "$mcp_url")" client
case "$status" in 302 | 303) ;; *) fail "The authorization answered $status instead of a redirect." ;; esac
location=$(header location)
case "$location" in "$base/sign-in?"* | /sign-in\?*) ;; *) fail "The browser was not sent to sign in: $(without_query "$location")$(oauth_error "$location")" ;; esac
return_to=$(query_param "$location" returnTo)
case "$return_to" in /api/platform/v1/auth/oauth/authorize\?*) ;; *) fail "The sign-in returns to $(without_query "$return_to")." ;; esac
sign_in client "$owner"
call GET "$base$return_to" client
case "$status" in 302 | 303) ;; *) fail "The authorization after the sign-in answered $status." ;; esac
location=$(header location)
case "$location" in "$base/consent?"* | /consent\?*) ;; *) fail "The browser was not sent to the consent screen: $(without_query "$location")$(oauth_error "$location")" ;; esac
authorization=$(query_param "$location" authorization)
call GET "$platform/auth/authorizations/$authorization" client
expect 200 "The consent"
[ "$(jq -r .data.attributes.product "$tmp/body")" = mcp-gateway ] || fail "The consent is not for the MCP Gateway."
step "The owner approves the access"
call POST "$platform/auth/authorizations/$authorization/decide" client \
  '{"data":{"type":"authorization-decisions","attributes":{"isApproved":true}}}'
expect 200 "The decision"
callback=$(jq -er .meta.redirectUri "$tmp/body")
case "$callback" in "$redirect_uri?"*) ;; *) fail "The browser was sent to $(without_query "$callback")." ;; esac
[ "$(query_param "$callback" state)" = "$state" ] || fail "The callback holds another state."
[ "$(query_param "$callback" iss)" = "$issuer" ] || fail "The callback holds another issuer."
code=$(query_param "$callback" code)
[ -n "$code" ] || fail "The callback holds no code$(oauth_error "$callback")."

step "The MCP client exchanges the code for a token"
call POST "$(jq -r .token_endpoint "$tmp/as")" none \
  "grant_type=authorization_code&client_id=$(uri "$client_id")&code=$(uri "$code")&redirect_uri=$(uri "$redirect_uri")&code_verifier=$verifier&resource=$(uri "$mcp_url")" \
  application/x-www-form-urlencoded
expect 200 "The token exchange"
access_token=$(jq -er .access_token "$tmp/body")

step "The MCP client lists the tools"
mcp tools/list '{}' "$access_token"
expect 200 "tools/list"
jq -e '.result.tools | type == "array"' "$tmp/rpc" > /dev/null || fail "tools/list failed: $(jq -c .error "$tmp/rpc")"
jq -e --arg name "$exposed_name" '.result.tools | any(.name == $name)' "$tmp/rpc" > /dev/null ||
  fail "tools/list does not list $exposed_name."
decision=allowed reason=granted permission=mcp_gateway/tool#call

step "The MCP client calls $exposed_name through the platform's gateway"
mcp tools/call "$(jq -cn --arg name "$exposed_name" '{name: $name, arguments: {}}')" "$access_token" "$exposed_name"
expect 200 "tools/call"
# Only codes are logged: a tool's output is the upstream system's data.
jq -e '.result and (.result.isError | not)' "$tmp/rpc" > /dev/null ||
  fail "tools/call failed: $(jq -c '.error.code // "isError"' "$tmp/rpc")"

if [ -n "$oauth_server_url" ]; then
  step "The MCP client calls $oauth_exposed_name, which goes with the owner's own account"
  mcp tools/call "$(jq -cn --arg name "$oauth_exposed_name" '{name: $name, arguments: {}}')" "$access_token" "$oauth_exposed_name"
  expect 200 "tools/call with OAuth per person"
  jq -e '.result and (.result.isError | not)' "$tmp/rpc" > /dev/null ||
    fail "tools/call with OAuth per person failed: $(jq -c '.error.code // "isError"' "$tmp/rpc")"
fi

# 4. The call's audit record: a call is no event, it goes only
# to the audit log. The owner reads it as the console does.
# audit_record: the call is the one record of the tool, and it has ended.
audit_record() {
  call GET "$gateway/audit-records?filter%5Btool%5D=$(uri "$tool_id")" console
  [ "$status" = 200 ] &&
    jq -e --arg decision "$decision" --arg reason "$reason" --arg permission "$permission" '
      .data | length == 1 and (.[0].attributes | .method == "tools/call" and .decision == $decision
        and .reason == $reason and .permission == $permission and .outcome == "succeeded")' \
      "$tmp/body" > /dev/null
}
step "The audit log shows the call, $decision"
retry 30 audit_record || fail "The audit log does not show the call as one $decision record that succeeded: $status $(errors)"

# A superuser's read past the tenant's row-level security.
if [ -n "${FUNDUS_PSQL:-}" ]; then
  step "The call has its audit record in the database, $decision"
  # shellcheck disable=SC2086
  record=$($FUNDUS_PSQL -tA -v ON_ERROR_STOP=1 -c "select id || ' ' || state || ' ' || decision || ' ' || reason || ' ' || permission || ' ' || outcome
    from mcp_gateway.audit_record where tenant_id = '$tenant_id' and item_id = '$tool_id' and method = 'tools/call'")
  [ "$(printf '%s\n' "$record" | grep -c .)" = 1 ] || fail "Not one audit record of the call: '$record'"
  [ "${record#* }" = "final allowed granted $permission succeeded" ] || fail "The audit record is '$record'."
fi

# 4. The tenant's webhook got the gateway's events of changes of state,
# signed with its secret.
if [ -n "$webhook_url" ]; then
  # delivered TYPE DATA: the newest delivery of an event of the tenant
  # from the gateway, of type TYPE, that the owner caused and whose `data` holds every field of the
  # JSON object DATA and whose `webhook-id` is the event's id, in
  # $tmp/delivery. Deliveries that are no such event are skipped.
  delivered() {
    curl -q -sf --max-time 10 "$webhook_inbox" |
      jq -ec --arg type "$1" --arg tenant "$tenant_id" --arg owner "$owner_id" --argjson data "$2" '
        [.[] | select((.body | try fromjson catch null) as $event
          | ($event | type) == "object" and ($event.data | type) == "object"
          and $event.type == $type and $event.tenantId == $tenant and $event.actor == {id: $owner, type: "user"}
          and $event.id == .id and ($data | to_entries | all(.value == $event.data[.key])))]
        | last // empty' > "$tmp/delivery"
  }
  # The Standard Webhooks signature of the delivery in $tmp/delivery.
  signed() {
    python3 -c '
import base64, hashlib, hmac, json, sys
delivery = json.load(open(sys.argv[1]))
key = base64.b64decode(sys.argv[2].removeprefix("whsec_"))
signed = "%s.%s.%s" % (delivery["id"], delivery["timestamp"], delivery["body"])
expected = "v1," + base64.b64encode(hmac.new(key, signed.encode(), hashlib.sha256).digest()).decode()
sys.exit(0 if expected in (delivery["signature"] or "").split(" ") else 1)
' "$tmp/delivery" "$webhook_secret"
  }
  step "The webhook receiver got mcp-gateway.virtual_server.created"
  retry 120 delivered mcp-gateway.virtual_server.created \
    "$(jq -cn --arg id "$virtual_server_id" '{virtualServerId: $id}')" ||
    fail "No mcp-gateway.virtual_server.created of $virtual_server_id reached the webhook receiver."
  signed || fail "The delivery's signature does not match the subscription's secret."
fi

echo "First run complete: $exposed_names called through $mcp_url."
