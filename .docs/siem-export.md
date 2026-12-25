# SIEM export

Every call through the gateway is recorded in its audit log, pseudonymised
([Data and pseudonymisation](./data-protection.md)). A call changes
nothing, so it is no event: the gateway does not send calls to a webhook.
A SIEM imports them as an **export of the audit log**, as JSON lines or as
OCSF, for a time range of your choice: a scheduled import, evidence for an
audit, or a SIEM without an HTTP collector. Forwarding calls to a SIEM as
they happen, in batches, is not part of this release.

Changes of state are events: approvals, grants, kill switches,
re-identifications, exports. The platform delivers them to any HTTP
collector through a tenant webhook (**Organization settings → Webhooks**)
for the event types `mcp-gateway.*`, signed with the
[Standard Webhooks](https://www.standardwebhooks.com/) scheme; fundus-platform
0.2 delivers them under their earlier types, `mcp_gateway.*`
(`mcp_gateway.server_registered` for `mcp-gateway.server.registered`). Their types,
`data`, actors and audience are in
[`@fundusstack/mcp-gateway-contracts`](../packages/mcp-gateway-contracts/README.md#events).
They carry the user ids of the administrators who acted, so agree on them
with your data protection officer
([Data and pseudonymisation](./data-protection.md#6-who-can-see-what)).

## Export

Export the audit log over a time range through the API, e.g. with an API
token of a service account (**Organization settings → Service accounts**)
that holds `mcp-gateway.read_audit`, or on the console's **Audit** page:

```bash
curl --fail -G "$BASE/api/mcp-gateway/v1/audit-records/export" \
  -H "authorization: Bearer $TOKEN" \
  --data-urlencode "format=ocsf" \
  --data-urlencode "filter[from]=2026-12-01T00:00:00Z" \
  --data-urlencode "filter[to]=2026-12-02T00:00:00Z" \
  -o audit-2026-12-01.ndjson
```

- Needs `mcp-gateway.read_audit`; without it the answer is an empty file
  (`200`) and no event. `filter[from]` is required; `filter[to]` defaults
  to now, and a later one counts as now. Both bound the calls' start time. The list's filters apply (`filter[decision]`,
  `filter[reason]`, `filter[outcome]`, `filter[virtualServer]`,
  `filter[server]`, `filter[tool]`, `filter[principal]`, `filter[client]`).
- The answer is `application/x-ndjson`, one object per line, oldest first,
  from one database snapshot: only calls that had finished by the end of
  the range.
- `format=json`: one audit record per line (the fields of the audit API,
  without the explanation).
- `format=ocsf`: one **OCSF 1.10.0 API Activity** event (`class_uid` 6003)
  with the **Security Control** profile per line: `action`/`disposition`
  from the decision (`Allowed`, `Denied`/`Blocked`, `Observed`/`Detected`),
  `severity` Informational, Low or Medium, `status` from the outcome,
  `actor.user.uid` the pseudonym, `src_endpoint.name` the client's label
  (`Client 2`, `Console` for a call from the console, `none` without a client). The full mapping is
  in the service (`ocsfApiActivityOf.ts`).
- Every export is itself recorded as the event
  `mcp-gateway.audit_records.exported` (who, format, range, count).
- An exported file is outside the gateway's retention and deletion:
  handle it under your own retention rules.

Neither the export nor the audit API names the MCP client of a call by its
id or name, only by its label in the organisation (`client`, "Client 2");
the client behind a label is disclosed only through a
[re-identification](./data-protection.md#4-re-identification-four-eyes).

Rules to start with, on the imported records:

| Rule                                                            | Records                                                              |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| Bursts of refusals of one pseudonym                             | `decision` `denied`, grouped by `principal` (OCSF: `actor.user.uid`) |
| Calls to a server in observe mode that enforcement would refuse | `decision` `observed` (OCSF: `disposition` `Detected`)               |
| Calls of a stopped tool, server or person                       | `reason` `stopped`                                                   |
