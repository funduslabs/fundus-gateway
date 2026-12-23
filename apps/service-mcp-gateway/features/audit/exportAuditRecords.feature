@platform
Feature: Export the audit records as JSON lines and as OCSF
  The final records of a time range, filtered like the list, streamed
  oldest first as JSON lines: the records themselves, or OCSF 1.10.0 API
  Activity events with the Security Control profile. Pseudonyms
  stay pseudonyms and clients labels; the client's id and name and the
  trace id are not exported. Each
  export emits `mcp-gateway.audit_records.exported` with the real actor,
  the format, the range and the number of records, never the other
  filters. Needs `mcp-gateway.read_audit`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And I remember "psn_01kbx2b7a0q9m4ngr5y8h3c6zt" as "pseudonym"
    And I remember "0193a000-0000-7003-8000-000000abc001" as "search"
    And the audit log of "acme" holds the record "first" with:
      """
      { "startedAt": "2026-11-30T08:00:00.000Z", "principal": "{pseudonym}", "itemId": "{search}",
        "clientId": "app_secret_client", "clientNumber": 1, "clientName": "Jane's agent", "traceId": "4bf92f3577b34da6a3ce929d0e0e4736" }
      """
    And the audit log of "acme" holds the record "second" with:
      """
      { "startedAt": "2026-11-30T09:00:00.000Z", "decision": "denied", "reason": "permission_missing",
        "outcome": "denied", "errorCode": -31001, "principal": "{pseudonym}" }
      """
    And the audit log of "acme" holds the record "third" with:
      """
      { "startedAt": "2026-11-30T10:00:00.000Z", "decision": "observed", "reason": "permission_missing",
        "principalType": "service_account", "principal": "sac_01kbx2b7a0q9m4ngr5y8h3c6zt" }
      """
    And the audit log of "acme" holds the record "later" with:
      """
      { }
      """

  @smoke @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: A JSON export holds the records of the range, oldest first, with client labels only
    When "ada" calls GET "/v1/audit-records/export?filter[from]=2026-11-30T00:00:00Z&filter[to]=2026-12-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And the response matches the documented schema
    And the response content type is "application/x-ndjson"
    And the response header "Content-Disposition" is "attachment; filename=\"audit-records.jsonl\""
    And the response header "Cache-Control" is "no-store"
    And the export holds the records "{first}, {second}, {third}" in this order at "/id"
    And line 1 of the export has the value "\"{pseudonym}\"" at "/principal"
    And line 1 of the export has the value "\"{search}\"" at "/itemId"
    And line 2 of the export has the value "-31001" at "/errorCode"
    And line 1 of the export has the value "\"Client 1\"" at "/client"
    And line 2 of the export has the value "null" at "/client"
    And line 1 of the export has no "clientId"
    And line 1 of the export has no "traceId"
    And line 1 of the export has no "explanation"
    And the response never holds "app_secret_client"
    And the response never holds "Jane's agent"
    And the response never holds "4bf92f3577b34da6a3ce929d0e0e4736"
    And the outbox holds 1 event "mcp-gateway.audit_records.exported" of "acme"
    And the platform received the event "mcp-gateway.audit_records.exported" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{ada}" },
        "data": { "format": "json", "from": "2026-11-30T00:00:00.000Z", "to": "2026-12-01T00:00:00.000Z", "recordCount": 3 } }
      """

  @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: An OCSF export holds one valid API Activity event per record
    When "ada" calls GET "/v1/audit-records/export?format=ocsf&filter[from]=2026-11-30T00:00:00Z&filter[to]=2026-12-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And the response header "Content-Disposition" is "attachment; filename=\"audit-records.ocsf.jsonl\""
    And the export holds 3 lines
    And every line of the export is a valid OCSF 1.10.0 API Activity event
    And the export holds the records "{first}, {second}, {third}" in this order at "/metadata/uid"
    And line 1 of the export has the value "6003" at "/class_uid"
    And line 1 of the export has the value "600399" at "/type_uid"
    And line 1 of the export has the value "\"1.10.0\"" at "/metadata/version"
    And line 1 of the export has the value "\"{acme}\"" at "/metadata/tenant_uid"
    And line 1 of the export has the value "\"{pseudonym}\"" at "/actor/user/uid"
    And line 1 of the export has the value "\"User\"" at "/actor/user/type"
    And line 1 of the export has the value "1" at "/action_id"
    And line 2 of the export has the value "2" at "/action_id"
    And line 2 of the export has the value "2" at "/disposition_id"
    And line 2 of the export has the value "\"-31001\"" at "/status_code"
    And line 2 of the export has the value "\"permission_missing\"" at "/unmapped/reason"
    And line 3 of the export has the value "3" at "/action_id"
    And line 3 of the export has the value "\"Service\"" at "/actor/user/type"
    And line 3 of the export has the value "\"service_account\"" at "/unmapped/principalType"
    And line 1 of the export has the value "\"Client 1\"" at "/src_endpoint/name"
    And line 2 of the export has the value "\"none\"" at "/src_endpoint/name"
    And the response never holds "app_secret_client"
    And the response never holds "Jane's agent"
    And the response never holds "4bf92f3577b34da6a3ce929d0e0e4736"
    And the platform received the event "mcp-gateway.audit_records.exported" with:
      """
      { "data": { "format": "ocsf", "recordCount": 3 } }
      """

  @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: An export is filtered like the list, and its event leaves the other filters out
    When "ada" calls GET "/v1/audit-records/export?filter[from]=2026-11-30T00:00:00Z&filter[principal]={pseudonym}&filter[decision]=denied" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And the export holds the records "{second}" in this order at "/id"
    And the platform received the event "mcp-gateway.audit_records.exported" with:
      """
      { "data": { "format": "json", "from": "2026-11-30T00:00:00.000Z", "recordCount": 1 } }
      """
    And the outbox never holds "{pseudonym}" in an event "mcp-gateway.audit_records.exported" of "acme"

  @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: Without an end the range ends at the time of the export
    When "ada" calls GET "/v1/audit-records/export?filter[from]=2026-11-30T00:00:00Z&filter[to]=2999-01-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And the export holds the records "{first}, {second}, {third}, {later}" in this order at "/id"
    And the platform received the event "mcp-gateway.audit_records.exported" with:
      """
      { "data": { "recordCount": 4 } }
      """

  @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: A large export streams every record in batches, ordered across ties at a batch boundary
    Given the audit log of "acme" holds 1200 records started on "2026-11-29"
    When "ada" calls GET "/v1/audit-records/export?filter[from]=2026-11-29T00:00:00Z&filter[to]=2026-11-30T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And the export holds 1200 lines
    And line 1 of the export has the value "\"0193a000-0000-7008-8000-000000000001\"" at "/id"
    And line 500 of the export has the value "\"0193a000-0000-7008-8000-000000000500\"" at "/id"
    And line 501 of the export has the value "\"0193a000-0000-7008-8000-000000000501\"" at "/id"
    And line 1200 of the export has the value "\"0193a000-0000-7008-8000-000000001200\"" at "/id"
    And the platform received the event "mcp-gateway.audit_records.exported" with:
      """
      { "data": { "recordCount": 1200 } }
      """

  @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: A call still running at the end of the range is not exported
    Given the audit log of "acme" holds the record "spanning" with:
      """
      { "startedAt": "2026-11-30T23:59:59.990Z", "finishedAt": "2026-12-01T00:00:01.000Z" }
      """
    When "ada" calls GET "/v1/audit-records/export?filter[from]=2026-11-30T00:00:00Z&filter[to]=2026-12-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the export holds the records "{first}, {second}, {third}" in this order at "/id"
    And the platform received the event "mcp-gateway.audit_records.exported" with:
      """
      { "data": { "recordCount": 3 } }
      """

  @operation:exportAuditRecords:403
  Scenario: Without mcp-gateway.read_audit the export is refused and no event
    When "bob" calls GET "/v1/audit-records/export?filter[from]=2026-11-30T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the outbox holds 0 events "mcp-gateway.audit_records.exported" of "acme"

  Scenario Outline: An export without a valid range or format is refused
    When "ada" calls GET "/v1/audit-records/export?<query>" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.audit_records.exported" of "acme"

    @operation:exportAuditRecords:400
    Examples:
      | query                                                             |
      | format=json                                                       |
      | filter[from]=2026-11-30T00:00:00Z&format=csv                      |
      | filter[from]=2026-11-30T10:00:00Z&filter[to]=2026-11-30T09:00:00Z |
      | filter[from]=2999-01-01T00:00:00Z                                 |
      | filter[from]=2026-11-30T00:00:00Z&filter[client]=app_secret_client |
      | filter[from]=2026-11-30T00:00:00Z&page[size]=10                   |
      | filter[from]=2026-11-30T00:00:00Z&filter[principal]=              |
      | filter[from]=2026-11-30T00:00:00Z&filter[decision]=,              |
      | filter[from]=2026-11-30T00:00:00.0009Z                            |

  @operation:exportAuditRecords:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/audit-records/export?filter[from]=2026-11-30T00:00:00Z" on the gateway
    Then the response status is 401
    And the response matches the documented schema
