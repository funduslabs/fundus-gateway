# 0013: Tool definition pinning and re-approval per tool

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §2, §4,
  [ADR 0002](./0002-mcp-proxy-design.md) §4,
  [ADR 0006](./0006-data-layer-and-outbox.md),
  [ADR 0008](./0008-server-registration-and-tool-discovery.md),
  [ADR 0009](./0009-server-approval-and-status.md)
- Amended by: [ADR 0015](./0015-mcp-endpoint.md) (the withheld-item error is `-31002`)
- Amends: [ADR 0002](./0002-mcp-proxy-design.md) §2.6 (step 6), §4.2 and
  its consequences (a changed definition withholds that tool, not its
  server); [ADR 0001](./0001-access-model-and-spicedb-schema.md) §3 (the
  proxy reads the tool's pin, not a server-wide "pending re-approval")

## Context

"Nothing changes silently" is a design principle of the gateway: a server
that changes a tool after it was approved (a rug pull) or adds hidden
instructions to a description (tool poisoning) must not reach a model
unnoticed. FUN-72 was written to pin every tool definition by a hash and,
on any difference, block the whole server until it is approved again; ADR
0002 §4.2 says the same. The product owner decided on 2026-12-01, and
these decisions replace that scope:

1. pinning and re-approval are per tool (and per prompt), not per server;
2. an **added** tool is listed as new, invisible and not callable until it
   is approved;
3. a **changed** tool pauses alone until its change is approved; the rest
   of the server keeps working;
4. a **removed** tool disappears, and its permissions are deleted;
5. changed server instructions are withheld until approved; prompts are
   pinned like tools, resource templates are pinned, resources are not;
6. the periodic check runs every 5 minutes by default, configurable, and
   also on upstream change notifications;
7. no automatic approval of changes in the first release;
8. one event `mcp_gateway.tool_definition_changed` per item, and no
   `mcp_gateway.server_blocked` on a change.

ADR 0009 already amended ADR 0001 §4 to match. Two questions of the ticket
were left open: how definitions are normalised before hashing, and what
happens to a call in flight when its tool changes.

## Decision

1. **The hash.** A tool's pinned hash is SHA-256, lowercase hex, over the
   canonical JSON (RFC 8785, the `canonicalize` package) of every member
   the server listed except the cache hints (`ttlMs`, `cacheScope`), as
   ADR 0002 §4.2 says: name, title, description, both schemas,
   annotations, `_meta` and any member a later protocol adds. **Nothing
   is normalised** beyond the canonical form: a change of whitespace, of
   Unicode normalisation form or of letter case is a change. Hidden
   instructions hide in exactly such details (trailing blank lines,
   look-alike characters), so a false alarm that an approver clears in a
   minute is the cheaper mistake. The upstream client hands over each tool
   as it was decoded, not a parsed copy, so no member is dropped before
   hashing. Definitions with a NUL character, an unpaired surrogate, a key
   `__proto__` (which JavaScript readers drop or misread) or a number
   without a canonical form are refused before they are hashed or stored,
   as discovery or check failures (ADR 0008).
2. **The pin.** Each tool stores the definition its server last listed
   with its hash, a `status` and the definition last approved with its
   hash (the pin) and time:

   | Status             | Meaning                                                                                 | Served |
   | ------------------ | --------------------------------------------------------------------------------------- | ------ |
   | `pending_approval` | No definition of it approved yet: waiting for its server or, if added later, for itself | no     |
   | `approved`         | The listed definition is the pinned one (a check constraint holds this)                 | yes    |
   | `changed`          | A new definition waits for re-approval; the pin is kept for the diff                    | no     |
   | `rejected`         | An approver refused the listed definition                                               | no     |

   A server's approval request lists each tool with its full definition
   and hash, so the approver sees every member that is pinned. Approving
   it (ADR 0009) pins those tools whose listed hash is still the
   request's. An input or output schema above 256 KB or 32 levels of
   nesting is refused at approval (`422` `tool_schema_too_large`, ADR 0002
   §7.4), for a server's and a tool's request alike; a registering
   principal who may approve then gets no approval on registration, and an
   approver rejects such a request. Only an `approved` tool has `approved` in SpiceDB, so the
   access model (ADR 0001 §2) already withholds every other tool; the
   proxy (FUN-73) additionally reads the status in PostgreSQL first and
   serves the pinned definition, never a live one.

3. **A difference is approved per tool.** A check compares each listed
   definition with the stored one, by upstream name, in one transaction of
   the tenant with the server locked:
   - **changed** (another hash than last listed): the new definition is
     stored, the tool becomes `changed` (or stays `pending_approval` when
     it never had a pin), loses `approved` in SpiceDB and gets an approval
     request of its own (`subjectType: tools`). An open request of the tool
     is withdrawn first, so a definition that changes again is never
     approved by a decision on an older one;
   - **added**: the tool is stored `pending_approval` with its SpiceDB
     object (tenant and server links, no `approved`) and its own request;
     the server grant covers it once it is approved (ADR 0001 §4);
   - **removed**: the tool, its open request and every relationship of it,
     grants included, are deleted.

   Each emits `mcp_gateway.tool_definition_changed` (`added`, `changed`,
   `removed`, with the new hash unless removed) with the gateway as actor
   (`system`). The server's status, its other tools and its SpiceDB state
   do not change, and no `server_blocked` is emitted. A tool's request
   holds the diff: the pinned definition it replaces (`previous`, `null`
   for an added tool), the new one (`current`), each with its hash, and
   the top-level members that differ (`changedFields`). The gateway is its
   requester. It follows the policy of servers (one approver, a reason for
   a rejection; ADR 0009 §2) and needs `mcp_gateway/server#approve` on the
   tool's server. Approving pins `current`, makes the tool `approved`,
   writes `approved` and emits `mcp_gateway.tool_approved`; rejecting makes
   it `rejected` and emits `mcp_gateway.tool_rejected`. Both carry the
   decided hash. A rejected tool stays rejected until its server lists
   another definition, which opens a new request. Nothing is approved
   automatically, not even a definition that returns to its pinned hash:
   that is a change like any other, with an empty diff.

4. **Change detection.** A new table `servers_definition_check` holds, per
   server, when it is checked next, when its tools were last listed in
   full and a lease. It holds ids and times only. Like the outbox (ADR
   0006 §7), a policy for the setting `app.definition_checker` lets each
   replica claim due rows of every tenant (`for update skip locked`, up to
   `definitionChecks.batchSize`, under `definitionChecks.lease`); each check
   then runs in a transaction of its row's tenant. Each claim writes a
   fresh lease token. A result is applied, and the check rescheduled, only
   while the row still holds that token, checked with the server and then
   the row locked; a new claim after an expired lease or a new URL replaces
   it. A replica that took too long therefore never overwrites a newer
   list, also when the URL changed back in between. A check fetches every
   page of a fresh `tools/list`, nothing cached, within
   `upstream.discoveryTimeout`, for servers that are `approved` or
   `blocked` (so an unblocked server is current). Others are only
   scheduled again. The interval is `definitionChecks.interval`, 5 minutes
   by default. A failed check is logged and leaves the time of the last
   full listing as it was, which the proxy reads for the rule of ADR 0002
   §4.4. The time lives in this table, not on the server, so a check does
   not change the server's `ETag`. A discovery at registration or after a
   new URL counts as a listing. A new URL stays a new definition of the
   whole server (ADR 0009 §4): it withdraws the tools' own requests, sets
   them back to `pending_approval` and the server's approval pins them
   again.
5. **A call in flight when its tool changes** (open question 2) is not
   completed: before the proxy passes a tool result to the client, it reads
   the tool's status again; a tool that is no longer `approved` gets its
   upstream request closed and the client an error (`-31002`, the
   withheld-item error of ADR 0002 §9), recorded as such in the audit. The
   call may already have acted on the target system, which cannot be
   undone. But its result came from a server whose behaviour changed after
   approval, and the result is what reaches the model. Built with
   `tools/call` (FUN-75).
6. **Existing rows** are not trusted. Their hash is one PostgreSQL
   computes over the stored `jsonb`, which never equals a canonical one.
   Tools of approved or blocked servers become `changed` at once, so they
   are withheld, with the old definition kept as the pin for the diff;
   their first check opens their re-approval and withdraws `approved` in
   SpiceDB; until then the permission check (ADR 0011) reads the status
   in PostgreSQL first and reports them unavailable. Server requests
   opened before carry a hash no tool has and an unknown (`null`)
   definition, since what the approver saw then is not known, so
   approving one pins nothing, and each tool is approved on its own once a
   check has listed it canonically. Every server is checked at once. The
   gateway is not released yet, so no installation should see this.

## Consequences

- ADR 0002 §2.6 step 6, §4.2 and the restrictive-option list are amended:
  the proxy checks the tool's pin, not a server-wide "pending
  re-approval", and a changed definition withholds that tool only.
- An approver handles one request per changed tool. A server that changes
  many tools at once opens as many requests. A bulk decision is a later
  console feature (FUN-93); the API stays per tool.
- The approval API answers two snapshot shapes (`servers`, `tools`), and
  the gateway can be a requester or close a request (`system`), so the
  SDK checks both. `@funduslabs/mcp-gateway-sdk` gets a minor version.
- Follow-ups, not built here because the gateway does not discover them
  yet:
  - **prompts**, **resource templates** and **server instructions** are
    pinned the same way once their discovery exists (`prompt_definition_changed`,
    `prompt_approved` and `prompt_rejected` are in the catalogue already;
    resource templates and instructions need event types);
  - **upstream change notifications**: the upstream client has no
    `subscriptions/listen` yet, so detection is periodic only. The stream
    of ADR 0002 §4.3 will set the server's check due at once;
  - an operation to check a server on demand, for the console.
- Decisions taken as the more restrictive option and open to revision:
  no normalisation before hashing; a call in flight loses its result; a
  definition that returns to its pin needs approval again; blocked servers
  are checked too; pre-existing pins are replaced by canonical ones only
  through re-approval.

## Alternatives considered

- **Block the whole server on any change** (the ticket's first scope, ADR
  0002 §4.2): one decision per change, but one changed tool would stop
  every other tool of a vendor server, and the product owner decided
  against it.
- **Normalising whitespace and Unicode before hashing:** fewer false
  alarms, but exactly the changes that hide instructions would pass.
- **Letting a call in flight finish:** the call was admitted under the
  approved definition, but its result would reach the model from a server
  known to have changed.
- **Restoring a tool automatically when its definition returns to the
  pin:** fewer requests, but a server could flip between two definitions
  and decide when the approved one is shown. That is an automatic
  approval, which decision 7 rules out.
- **Hashing only name, title, description, schemas and annotations** (the
  ticket's list): `_meta` and members of later protocol versions can carry
  text a client shows to the model, so every member counts, as ADR 0002
  §4.2 already said.
- **The check schedule on `servers_server`:** one table fewer, but a
  cross-tenant policy on the server table would show the checker every
  column of every tenant's servers, and each check would change the
  server's version.
