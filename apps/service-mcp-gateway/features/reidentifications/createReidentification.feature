Feature: Request a re-identification
  A person with `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`
  asks who is behind the pseudonym of audit records they cite, with a
  reason. The request waits for a second person; nothing is
  revealed yet. It emits `mcp-gateway.reidentification.requested`, which
  carries ids only, never the pseudonym, the records or the reason.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.reidentify_audit"
    And "carol" holds the permission "mcp-gateway.read_audit"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.reidentify_audit"
    And "dave" holds the permission "mcp-gateway.read_audit"
    And "erin" is a user of "acme"
    And "erin" holds the permission "mcp-gateway.use"
    And "erin" holds the permission "mcp-gateway.read_audit"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Support desk", "slug": "support", "tools": [ { "toolId": "{jiraSearch}" } ] } } }
      """
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{"query": "q3 numbers"}'
    And the audit record of "acme" names "bob" by a pseudonym I remember as "bobPseudonym"
    And I remember the latest audit record of "acme" as "bobCall"

  @operation:createReidentification:201 @operation:listApprovals:200
  @event:mcp-gateway.reidentification.requested
  Scenario: A person requests the re-identification of a pseudonym
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And I remember the response value "/data/id" as "request"
    And the response value "/data/attributes/status" is "requested"
    And the response value "/data/attributes/pseudonym" is "{bobPseudonym}"
    And the response value "/data/attributes/requester/id" is "{carol}"
    And the response value "/data/attributes/decision" is "null"
    And the response value "/data/relationships/auditRecords/data/0/id" is "{bobCall}"
    And the response does not contain "{bob}"
    And the platform received the event "mcp-gateway.reidentification.requested" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{carol}" },
        "data": { "reidentificationId": "{request}" } }
      """
    And no event of "acme" in the outbox holds "{bobPseudonym}"
    And no event of "acme" in the outbox holds "{bobCall}"
    And no event of "acme" in the outbox holds "exfiltration"
    When "alice" calls GET "/v1/approvals" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/subjectType" is "servers"

  @operation:createReidentification:201 @operation:createReidentification:409
  @event:mcp-gateway.reidentification.requested
  Scenario: A retry with the same Idempotency-Key replays the request instead of refusing it
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with the header "Idempotency-Key" "reidentify-bob" and:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 201
    And I remember the response value "/data/id" as "request"
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with the header "Idempotency-Key" "reidentify-bob" and:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/id" is "{request}"
    And the outbox holds 1 event "mcp-gateway.reidentification.requested" of "acme"
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "reidentification_open"

  @operation:createReidentification:403
  Scenario: A replay is refused to a caller who lost the permissions meanwhile
    Given "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with the header "Idempotency-Key" "reidentify-bob" and:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    And SpiceDB lost the relationship "tenant:{acme}#assigned_mcp_gateway_reidentify_audit@user:{carol}"
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with the header "Idempotency-Key" "reidentify-bob" and:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response does not contain "{bobPseudonym}"

  @operation:createReidentification:409
  Scenario: A request for a pseudonym that waits for a decision is refused
    Given "carol" requested the re-identification "first" of the audit record "bobCall"
    When "dave" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "The same occasion, asked a second time." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "reidentification_open"
    And the response matches the documented schema

  @operation:createReidentification:409
  Scenario: The person behind an erased pseudonym cannot be re-identified
    Given the person behind the pseudonym "bobPseudonym" of "acme" was erased
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "subject_erased"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.reidentification.requested" of "acme"

  @operation:createReidentification:400
  Scenario: Records of two pseudonyms are refused
    Given "alice" granted the permission "carolSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{carol}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And I remember the latest audit record of "acme" as "carolCall"
    When "dave" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Two people searched for the same thing." },
        "relationships": { "auditRecords": { "data": [
          { "type": "audit-records", "id": "{bobCall}" }, { "type": "audit-records", "id": "{carolCall}" } ] } } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response value "/errors/0/source/pointer" is "/data/relationships/auditRecords/data"
    And the response matches the documented schema

  Scenario Outline: An invalid request is refused
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications", "attributes": { "reason": "<reason>" },
        "relationships": { "auditRecords": { "data": <records> } } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:createReidentification:400
    Examples:
      | reason                                                   | records                                                                                    |
      | Too short.                                               | [ { "type": "audit-records", "id": "{bobCall}" } ]                                         |
      | Suspected data exfiltration through the ticket search.   | []                                                                                         |
      | Suspected data exfiltration through the ticket search.   | [ { "type": "audit-records", "id": "{bobCall}" }, { "type": "audit-records", "id": "{bobCall}" } ] |
      | Suspected data exfiltration through the ticket search.   | [ { "type": "audit-records", "id": "{bobPseudonym}" } ]                                    |

  @operation:createReidentification:404
  Scenario: An audit record that does not exist is not found
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "0193a000-0000-7008-8000-000000000000" } ] } } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

  @operation:createReidentification:403
  Scenario: Reading the audit log alone is not enough to request
    When "erin" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @operation:createReidentification:403
  Scenario: A service account cannot request a re-identification
    Given "auditor" is a service account of "acme"
    And "auditor" holds the permission "mcp-gateway.use"
    And "auditor" holds the permission "mcp-gateway.reidentify_audit"
    And "auditor" holds the permission "mcp-gateway.read_audit"
    When "auditor" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "person_required"

  @operation:createReidentification:201
  Scenario: A client acting for a person requests a re-identification for her
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" through the application "agent" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 201
    And the response value "/data/attributes/status" is "requested"
    And the response value "/data/attributes/requester/id" is "{carol}"

  @operation:createReidentification:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/reidentifications" on the gateway
    Then the response status is 401
    And the response matches the documented schema
