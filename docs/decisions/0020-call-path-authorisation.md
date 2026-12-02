# 0020: Authorisation in the call path

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §3, §7, §8,
  [ADR 0002](./0002-mcp-proxy-design.md) §2.6, §8, §9,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §2,
  [ADR 0004](./0004-call-path-capacity-and-event-delivery.md),
  [ADR 0016](./0016-tools-list.md) §2,
  [ADR 0017](./0017-tool-call-forwarding.md) §1, §2,
  [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §7.4.8
- Amends: [ADR 0016](./0016-tools-list.md) §2 (`gateway#admitted` is part of
  the list's evaluation), [ADR 0017](./0017-tool-call-forwarding.md) §1.2,
  §2.1 (the evaluation runs before the tool's state in PostgreSQL is told,
  and decides `allowed`, `observed` or `denied`)

## Context

FUN-74 and FUN-75 built `tools/list` and `tools/call` with a first
authorisation: `gateway#admitted` checked for every request before the
method's handler, then `tool#admit` for the tools of a list or the called
tool. That is two requests to the platform's authorisation API per call,
while ADR 0001 §3 and ADR 0004 count one evaluation batch of three per
`tools/call`, inside the 20 ms p95 budget. FUN-76 completes the
authorisation: `tool#call` evaluated for the audit (observe mode, ADR 0001
§7), the decision handed to the audit step (FUN-78), the catalog link of a
refusal (ADR 0002 §9), and the latency of the checks measured for the
benchmark (FUN-92). The ticket names two ways to filter a list,
`GET /authz/resources` when few tools are visible and one
`POST /authz/evaluations` per page otherwise.

## Decision

1. **One evaluation per `tools/call`.** After the tool is resolved in
   PostgreSQL, one `POST /authz/evaluations` with the caller's forwarded
   JWT asks `gateway#admitted`, `tool#admit` and `tool#call`, fully
   consistent and never cached (ADR 0001 §8: no ZedToken until the
   platform applies freshness for its own membership writes). The endpoint
   no longer admits the caller separately for `tools/list` and
   `tools/call` (`methodsAdmittingInTheirEvaluation`); every other method
   still is admitted before its handler.
2. **Precedence.** The answer is read in this order: the caller's
   admission (not admitted: `-31001` naming `mcp_gateway.use` or `-31003`,
   as before, ADR 0002 §9); then the tool's state in PostgreSQL (moved,
   blocked, not approved, not checked recently; ADR 0017 §1.2); then
   `tool#admit` (`-31001` naming `mcp_gateway/tool#call`). A request
   refused before its tool is known (malformed params, unknown name, a tool
   its server no longer lists, a cursor the gateway did not issue) asks
   `gateway#admitted` on its own first, and so does a tool the state in
   PostgreSQL refuses, so a stopped person can tell neither from the other
   by the answer or by the time it takes; only a callable tool (approved,
   on an approved server checked recently, which the catalog shows anyway)
   gets the evaluation of three checks. A successful call therefore costs
   one request; a refused one costs the same request as an unknown name
   (two for a caller who is not admitted: the admission check and the
   question why, ADR 0002 §9).
3. **The decision.** `tool#admit` is what is enforced: without it the
   call is refused, whatever `tool#call` answered. With it, `tool#call`
   held: `allowed`, reason `granted`; `tool#call` did not hold (the server
   is in observe mode): `observed`, reason `permission_missing`; the call
   goes through. A refusal at
   admission, state or permission: `denied`, with the reason of ADR 0003
   §2 (`permission_missing`, `stopped`, `awaiting_approval`,
   `server_unchecked`, `invalid_request` for a moved tool). The
   permission is `mcp_gateway/tool#call`, or `mcp_gateway/gateway#admitted`
   for a refused caller. The decision goes to the audit step
   (`recordToolCall`) for every call whose tool is known, refusals
   included (ADR 0002 §8.2). A later step that refuses the call turns the
   decision into `denied` with its reason, as ADR 0003 §2 requires:
   `invalid_request` for arguments, `Mcp-Param-*` headers and an input
   schema the gateway cannot check, `connection_missing` for a missing credential, and the reason of an
   outcome the gateway refuses after the forward (`input_refused`, or a
   tool changed or stopped meanwhile). A `Mcp-Param-*` header that differs
   from its argument stays a protocol error (`-32020`) without an audit
   record (ADR 0002 §8.2).
4. **The next step.** A missing `tool#call` says so in the message, asks
   the person to turn to an administrator of the MCP gateway, and links the
   console's catalog at the tenant origin (`data.url`,
   `<origin>/mcp-gateway/catalog`, from the `X-Forwarded-*` headers of the
   platform proxy; left out without them), where the tool is visible with
   the reason it cannot be used (ADR 0014). The console page is built by
   FUN-95; a link to the item itself follows when that page can show one.
5. **Lists: one evaluation for the page's candidates.** `tools/list`
   evaluates `gateway#admitted` and `tool#admit` of every selected tool
   after the cursor in one evaluation (up to 499 tools; a virtual server
   holds at most 500, so the 500th is a second evaluation, which asks
   `gateway#admitted` again, and a stop it sees discards the whole list). `GET /authz/resources`
   is not used: it returns every tool of the tenant the caller is admitted
   to, so its cost grows with the tenant's grants, not with the virtual
   server, and its result must be intersected with the selection anyway;
   whether "few tools are visible" is only known after asking. G-0011
   §7.4.8 allows the SQL selection plus one evaluation. FUN-92 may revisit
   this with measurements.
6. **Service accounts** are checked exactly like users: the subject is the
   principal of the forwarded JWT, user or service account, and grants
   reach them as ADR 0001 §5 defines.
7. **Latency.** Each request of the call path to the authorisation API is
   timed in the histogram `mcp_gateway.authz.duration` (seconds) by
   `mcp.method.name`, with `error.type` when it fails, in buckets from
   1 ms to 2.5 s. Every request of the path goes through it, the
   admission check on its own and the question why a caller is not
   admitted included, so its count per method is the number of requests
   the path sends; the features read it from the Prometheus endpoint.

## Consequences

- A successful `tools/call` and a `tools/list` of up to 499 tools each
  cost one request to the authorisation API, as ADR 0001 §3 and ADR 0004
  assume.
- Observe mode (FUN-79) only needs the `server#observed` relationship:
  the call path already admits and marks such calls `observed`.
- The audit work (FUN-78) writes `decision`, `reason` and `permission`
  from the decision it is handed, and `wouldHaveBeenDenied` for
  `observed`.
- The kill switch (FUN-80) takes effect on the next request: no
  authorisation result is cached anywhere.

## Alternatives considered

- **Keeping the separate admission check:** simpler, but a second
  request to the platform on every call, whose CPU per checked call
  limits the call rate (ADR 0004).
- **Reading the tool's state before the evaluation, as before:** a
  refused call would save the evaluation, but every successful call would
  pay for a separate admission check, or a stopped person would learn the
  state of tools.
- **`GET /authz/resources` for lists:** see decision 5.
- **Answering a denied call like an unknown tool:** rejected by ADR 0002
  §9 ("no dead ends").
