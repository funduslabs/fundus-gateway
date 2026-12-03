# SIEM forwarding

The gateway sends one event for every tool call and for every change an
administrator makes. The platform delivers them to your SIEM (or any HTTP
collector) through a **tenant webhook**, signed with the
[Standard Webhooks](https://www.standardwebhooks.com/) scheme. For batch
imports, the audit log is exported as JSON lines or OCSF.

| Way                                           | For                                                                   | Latency   | Who sets it up                       |
| --------------------------------------------- | --------------------------------------------------------------------- | --------- | ------------------------------------ |
| [Tenant webhook](#1-tenant-webhook)           | real-time alerting and correlation                                    | seconds   | holder of `platform.manage_webhooks` |
| [Audit export](#5-audit-export-json-and-ocsf) | batch import, evidence for an audit, a SIEM without an HTTP collector | on demand | holder of `mcp_gateway.read_audit`   |

Both carry the person as a pseudonym, never their name or user id
([Data and pseudonymisation](./data-protection.md)).

## 1. Tenant webhook

**In the console:** **Organization settings → Webhooks → Add webhook.**

1. **Endpoint URL:** your collector's `https` URL, e.g. the HTTP Event
   Collector of your SIEM or a small relay in front of it
   ([Verify](#3-verify-every-delivery)).
2. **Event types,** one per line:
   - `mcp_gateway.tool_called` and `mcp_gateway.tool_denied`: every
     audited tool call, allowed (or admitted in observe mode) and refused.
     People appear only as pseudonyms. Start with these two;
   - `mcp_gateway.*`: every event of the gateway, administrative changes
     included (approvals, grants, kill switches, re-identifications,
     exports). These carry the **user ids** of the administrators who
     acted, and grants the user or team id they were granted to;
   - `*`: every event of every product the tenant holds a license of, the
     platform's own included (sign-ins and user changes name people).

   A webhook filters by event type only: the `audience` of an event (who
   may see it in the platform) does not restrict deliveries. Whoever
   receives the deliveries sees what the chosen types carry, so agree on
   the types with your data protection officer
   ([Data and pseudonymisation](./data-protection.md#6-who-can-see-what)).

3. **Create webhook,** then **copy the signing secret** (`whsec_…`). It is
   shown once. Store it where your collector reads it.

**Through the API** (the same, for automation): with an API token of a
service account (**Organization settings → Service accounts**) that holds
`platform.manage_webhooks`:

```bash
curl -X POST "$BASE/api/platform/v1/webhook/subscriptions" \
  -H "authorization: Bearer $TOKEN" -H "content-type: application/vnd.api+json" \
  -d '{"data":{"type":"webhook-subscriptions","attributes":{
        "url":"https://siem.example.com/fundus","description":"SIEM",
        "eventTypes":["mcp_gateway.*"]}}}'
# the answer's meta.secret is the signing secret, shown once
```

**Endpoints the platform refuses.** Only `https` URLs, and only hosts on
the public internet, unless the operator allows more in
`fundus.config.yaml`:

```yaml
platform:
  webhooks:
    allowHttp: false # true only for a test receiver
    allowedPrivateAddresses: # exact IP addresses of internal collectors
      - 10.20.30.40
```

A host name is checked again when the platform connects, so a name that
resolves to a private address is refused unless that address is listed.

## 2. What a delivery looks like

One `POST` per event, the body the event as JSON
(`application/json`), with three headers:

| Header              | Content                                                                         |
| ------------------- | ------------------------------------------------------------------------------- |
| `webhook-id`        | the event's id (`evt_…`); the same on every retry, so use it to drop duplicates |
| `webhook-timestamp` | seconds since 1970 when this attempt was signed                                 |
| `webhook-signature` | `v1,<base64>`, space-separated when several secrets sign (during a rotation)    |

A refused tool call (the person lacks the permission), as delivered:

```json
{
  "id": "evt_01m8x3rw4whczzgp9tdjhga07x",
  "type": "mcp_gateway.tool_denied",
  "source": "fundus-mcp-gateway",
  "tenantId": "ten_01m8x3psqwv2sarv7kvrpmgfbd",
  "occurredAt": "2026-12-03T04:49:29.245Z",
  "actor": { "type": "user", "id": "psn_qjyxwmypytydmq23xknsn0tgjp", "pseudonymous": true },
  "audience": [
    {
      "kind": "permission",
      "resource": "tenant:ten_01m8x3psqwv2sarv7kvrpmgfbd",
      "permission": "mcp_gateway_read_audit"
    }
  ],
  "data": {
    "auditRecordId": "aud_01m8x3q2d3e4f5g6h7j8k9m0n1",
    "virtualServerId": "vsr_01m8x3pwa1b2c3d4e5f6g7h8j9",
    "serverId": "srv_01m8x3pv9k8m7n6p5q4r3s2t1v",
    "method": "tools/call",
    "itemType": "tool",
    "itemId": "tol_01m8x3pw44aen50fd66fnkb0n7",
    "exposedName": "jira__create_issue",
    "decision": "denied",
    "reason": "permission_missing",
    "permission": "mcp_gateway/tool#call",
    "outcome": "denied",
    "errorCode": -31001,
    "durationMs": 14
  }
}
```

**The call events** (`tool_called`, `tool_denied`) always carry:

| Field                                                  | Meaning                                                                                                                                                                                                                 |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `actor`                                                | a person as `{ type: "user", id: "psn_…", pseudonymous: true }`, never with `act`; a service account as `{ type: "service_account", id: "sac_…" }`, with `act` (the id of the OAuth application) when its token has one |
| `auditRecordId`                                        | the audit record of the call: look it up in the console or the audit API                                                                                                                                                |
| `virtualServerId`, `serverId`, `itemId`, `exposedName` | where the call went; ids of shared objects, never of the person                                                                                                                                                         |
| `decision`                                             | `allowed`, `observed` (admitted only because the server is in observe mode; then `wouldHaveBeenDenied: true`) or `denied`                                                                                               |
| `reason`                                               | `granted`, `permission_missing`, `awaiting_approval`, `stopped`, `server_unchecked`, `connection_missing`, `invalid_request`, `input_refused`                                                                           |
| `outcome`                                              | `succeeded`, `failed`, `denied`, `timed_out`, `cancelled`, `abandoned`, `unknown`                                                                                                                                       |
| `errorCode`                                            | the JSON-RPC code returned to the client, when there was one (`-31001` … `-31007` are the gateway's)                                                                                                                    |

Fields are left out, not sent as `null`, when they do not apply: a refusal
before the tool resolved has no `serverId`, `itemId` or `permission`. A
request that never names a callable tool (malformed, unknown tool name)
produces no event.

Never in an event: the person's name, email or user id, the MCP client,
trace or request ids, tool arguments, tool results, resource URIs.

**Schemas.** Every event type, its `data`, its actors and its audience
are in [`@funduslabs/mcp-gateway-contracts`](../packages/mcp-gateway-contracts/README.md#events)
as zod schemas (`eventSchema`, `eventCatalogue`). A TypeScript collector
can parse with them:

```ts
import { eventSchema } from "@funduslabs/mcp-gateway-contracts";

const event = eventSchema.parse(JSON.parse(body)); // typed by event.type
```

New event types and optional fields are minor versions of that package;
update it before the gateway, or parse leniently.

Useful SIEM rules to start with:

| Rule                                                            | Events                                                               |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| Bursts of refusals of one pseudonym                             | `tool_denied` grouped by `actor.id`                                  |
| Calls to a server in observe mode that enforcement would refuse | `tool_called` with `wouldHaveBeenDenied: true`                       |
| A changed tool definition (possible supply-chain change)        | `tool_definition_changed`, then `tool_approved` or `tool_rejected`   |
| Kill switches                                                   | `kill_switch_triggered`, `kill_switch_released`                      |
| Re-identifications                                              | `reidentification_requested`, `…_approved`, `pseudonym_reidentified` |
| Audit exports                                                   | `audit_records_exported`                                             |

## 3. Verify every delivery

Reject a delivery unless its signature matches. The signed content is
`<webhook-id>.<webhook-timestamp>.<raw body>`, signed with HMAC-SHA256
with the secret's bytes (base64 after `whsec_`). Check the **raw** body,
before any JSON parsing, and refuse old timestamps against replays.

Python (standard library only):

```python
import base64, binascii, hashlib, hmac, re, time

def verify(secret: str, headers: dict, body: bytes, tolerance: int = 300) -> None:
    """Raises ValueError unless the delivery is signed with the subscription's secret."""
    msg_id = headers.get("webhook-id") or ""
    timestamp = headers.get("webhook-timestamp") or ""
    signatures = headers.get("webhook-signature") or ""
    if not msg_id or not signatures or not re.fullmatch(r"[0-9]{1,15}", timestamp):
        raise ValueError("missing or malformed webhook headers")
    if abs(time.time() - int(timestamp)) > tolerance:
        raise ValueError("timestamp outside the tolerance")
    try:
        key = base64.b64decode(secret.removeprefix("whsec_"), validate=True)
    except binascii.Error as error:
        raise ValueError("malformed secret") from error
    signed = f"{msg_id}.{timestamp}.".encode() + body
    expected = base64.b64encode(hmac.new(key, signed, hashlib.sha256).digest())
    for signature in signatures.split(" "):
        version, _, value = signature.partition(",")
        if version == "v1" and hmac.compare_digest(value.encode("utf-8", "replace"), expected):
            return
    raise ValueError("no valid signature")
```

Node.js (no dependencies):

```js
import { createHmac, timingSafeEqual } from "node:crypto";

/** Throws unless the delivery is signed with the subscription's secret. */
export function verify(secret, headers, body, toleranceSeconds = 300) {
  const id = headers["webhook-id"];
  const timestamp = headers["webhook-timestamp"];
  const signatures = headers["webhook-signature"];
  if (!id || !signatures || !/^[0-9]{1,15}$/.test(timestamp ?? "")) {
    throw new Error("missing or malformed webhook headers");
  }
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSeconds) {
    throw new Error("timestamp outside the tolerance");
  }
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.`).update(body).digest();
  const valid = signatures.split(" ").some((signature) => {
    const [version, value] = signature.split(",");
    const given = Buffer.from(value ?? "", "base64");
    return version === "v1" && given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!valid) throw new Error("no valid signature");
}
```

Both were checked against a delivery of the compose bundle, and refuse a
changed body, a missing header and a malformed timestamp. The Standard
Webhooks libraries (`standardwebhooks` for JavaScript, Python, Go, Java,
…) do the same.

Answer `2xx` quickly once the delivery is verified and stored; do the
SIEM ingestion after. Many SIEMs cannot verify HMAC signatures
themselves: put a small relay (the function above plus a forward) in
front of them, or let your log shipper verify.

## 4. Retries, order and operations

- **At least once.** A delivery that does not answer `2xx` within 10
  seconds is retried after 30 seconds, doubling each time, up to 8
  attempts (`platform.webhooks.maxAttempts`, `platform.durations.webhookRetry`,
  `webhookTimeout`). Drop duplicates by `webhook-id`.
- **No order.** Sort by `occurredAt`; retries arrive late.
- **Self-disabling.** After 50 failed attempts in a row
  (`webhooks.disableAfterFailures`) the subscription disables itself
  (**Disabled after failures**). Fix the endpoint, then **Enable** it on
  the webhook's page. Events are not queued while it is disabled.
- **Delivery log.** The webhook's page lists every delivery with its
  attempts, the endpoint's HTTP status and a summary of any error, and
  redelivers one. Entries are kept
  30 days (`durations.webhookRetention`).
- **Rotate the secret** on the webhook's page: the new secret signs at
  once, and the old one keeps signing alongside for 24 hours
  (`durations.webhookSecretOverlap`), so `webhook-signature` then holds two
  signatures and the verifiers above accept either. Switch your collector
  within that window.
- **License.** While the tenant's license of the gateway has no access,
  its events are delivered to no subscription.
- **Retention.** Your SIEM keeps the events by its own rules, outside the
  gateway's deletion. The [data protection guide](./data-protection.md#7-deletion)
  explains what that means for pseudonyms.

## 5. Audit export (JSON and OCSF)

When a webhook does not fit (a batch import, evidence for an audit), export
the audit log over a time range through the API, e.g. with an API token of
a service account that holds `mcp_gateway.read_audit` (the console's
**Audit** page offers the same once it ships):

```bash
curl --fail -G "$BASE/api/mcp-gateway/v1/audit-records/export" \
  -H "authorization: Bearer $TOKEN" \
  --data-urlencode "format=ocsf" \
  --data-urlencode "filter[from]=2026-12-01T00:00:00Z" \
  --data-urlencode "filter[to]=2026-12-02T00:00:00Z" \
  -o audit-2026-12-01.ndjson
```

- Needs `mcp_gateway.read_audit`; without it the answer is an empty file
  (`200`) and no event. `filter[from]` is required; `filter[to]` defaults
  to now, and a later one counts as now. Both bound the calls' start time. The list's filters apply (`filter[decision]`,
  `filter[reason]`, `filter[outcome]`, `filter[virtualServer]`,
  `filter[server]`, `filter[tool]`, `filter[principal]`).
- The answer is `application/x-ndjson`, one object per line, oldest first,
  from one database snapshot: only calls that had finished by the end of
  the range.
- `format=json`: one audit record per line (the fields of the audit API,
  without the explanation).
- `format=ocsf`: one **OCSF 1.10.0 API Activity** event (`class_uid` 6003)
  with the **Security Control** profile per line: `action`/`disposition`
  from the decision (`Allowed`, `Denied`/`Blocked`, `Observed`/`Detected`),
  `severity` Informational, Low or Medium, `status` from the outcome,
  `actor.user.uid` the pseudonym. The full mapping is
  [ADR 0030 §5](./decisions/0030-audit-api-and-export.md).
- Every export is itself recorded as the event
  `mcp_gateway.audit_records_exported` (who, format, range, count).
- An exported file is outside the gateway's retention and deletion:
  handle it under your own retention rules.

Neither the export nor the audit API names the MCP client of a call; the
client is disclosed only through a [re-identification](./data-protection.md#4-re-identification-four-eyes).
