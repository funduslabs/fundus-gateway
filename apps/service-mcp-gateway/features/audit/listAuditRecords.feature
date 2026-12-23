@platform
Feature: List the audit records
  The tenant's audit log, one record per call, newest first, filtered by
  time range, decision, reason, outcome, virtual server, server, tool and
  principal. A person is named by their pseudonym only, a client by its label
  ("Client 1"); the client's id and name and the trace id are not shown.
  Readable with `mcp-gateway.read_audit` only.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.manage_servers"
    And I remember "psn_01kbx2b7a0q9m4ngr5y8h3c6zt" as "pseudonym"
    And I remember "0193a000-0000-7002-8000-000000abc001" as "support"
    And I remember "0193a000-0000-7001-8000-000000abc001" as "jira"
    And I remember "0193a000-0000-7003-8000-000000abc001" as "search"
    And the audit log of "acme" holds the record "allowed" with:
      """
      { "startedAt": "2026-11-30T08:00:00.000Z", "principal": "{pseudonym}", "virtualServerId": "{support}",
        "serverId": "{jira}", "itemId": "{search}", "clientId": "app_secret_client", "clientNumber": 1,
        "clientName": "Jane's agent", "traceId": "4bf92f3577b34da6a3ce929d0e0e4736" }
      """
    And the audit log of "acme" holds the record "denied" with:
      """
      { "startedAt": "2026-11-30T09:00:00.000Z", "decision": "denied", "reason": "permission_missing",
        "outcome": "denied", "errorCode": -31001, "serverId": "{jira}" }
      """
    And the audit log of "acme" holds the record "observed" with:
      """
      { "startedAt": "2026-11-30T10:00:00.000Z", "decision": "observed", "reason": "permission_missing",
        "outcome": "failed", "errorCode": -31005, "virtualServerId": "{support}", "principal": "{pseudonym}" }
      """
    And the audit log of "acme" holds the record "agent" with:
      """
      { "startedAt": "2026-11-30T11:00:00.000Z", "principalType": "service_account",
        "principal": "sac_01kbx2b7a0q9m4ngr5y8h3c6zt", "itemId": "{search}", "decision": "denied", "reason": "stopped",
        "outcome": "denied", "errorCode": -31003 }
      """

  @smoke @operation:listAuditRecords:200
  Scenario: An auditor sees every record, newest first, under pseudonyms and client labels
    When "ada" calls GET "/v1/audit-records" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{agent}, {observed}, {denied}, {allowed}" in this order
    And the response value "/data/3/attributes/principal" is "{pseudonym}"
    And the response value "/data/3/attributes/decision" is "allowed"
    And the response value "/data/3/relationships/virtualServer/data/id" is "{support}"
    And the response value "/data/3/relationships/tool/data/id" is "{search}"
    And the response value "/data/0/attributes/principalType" is "service_account"
    And the response value "/data/3/attributes/client" is "Client 1"
    And the response value "/data/0/attributes/client" is "null"
    And the response never holds "app_secret_client"
    And the response never holds "Jane's agent"
    And the response never holds "4bf92f3577b34da6a3ce929d0e0e4736"

  Scenario Outline: Records are filtered and sorted
    When "ada" calls GET "/v1/audit-records?<query>" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "<listed>" in this order

    @operation:listAuditRecords:200
    Examples:
      | query                                                                    | listed                                    |
      | filter[from]=2026-11-30T09:00:00Z&filter[to]=2026-11-30T11:00:00Z        | {observed}, {denied}                      |
      | filter[from]=2026-11-30T10:00:00.000Z                                    | {agent}, {observed}                       |
      | filter[to]=2026-11-30T09:30:00%2B01:00                                   | {allowed}                                 |
      | filter[decision]=denied                                                  | {agent}, {denied}                         |
      | filter[decision]=observed,allowed                                        | {observed}, {allowed}                     |
      | filter[reason]=stopped                                                   | {agent}                                   |
      | filter[outcome]=failed                                                   | {observed}                                |
      | filter[virtualServer]={support}                                          | {observed}, {allowed}                     |
      | filter[server]={jira}                                                    | {denied}, {allowed}                       |
      | filter[tool]={search}                                                    | {agent}, {allowed}                        |
      | filter[principal]={pseudonym}                                            | {observed}, {allowed}                     |
      | filter[principal]=sac_01kbx2b7a0q9m4ngr5y8h3c6zt                         | {agent}                                   |
      | filter[client]=Client%201                                                | {allowed}                                 |
      | filter[decision]=denied&filter[tool]={search}                            | {agent}                                   |
      | sort=startedAt                                                           | {allowed}, {denied}, {observed}, {agent}  |
      | sort=-startedAt&page[size]=1                                             | {agent}                                   |

  @operation:listAuditRecords:200
  Scenario: The next page continues after the cursor
    When "ada" calls GET "/v1/audit-records?page[size]=3" on "mcp-gateway"
    Then the response lists the resources "{agent}, {observed}, {denied}" in this order
    And I remember the response value "/links/next" as "next"
    When "ada" follows the link "{next}" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{allowed}" in this order
    And I remember the response value "/links/prev" as "prev"
    When "ada" follows the link "{prev}" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{agent}, {observed}, {denied}" in this order

  @operation:listAuditRecords:403
  Scenario: Without mcp-gateway.read_audit the list is refused
    When "bob" calls GET "/v1/audit-records" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  Scenario Outline: A filter the audit log does not know is refused
    When "ada" calls GET "/v1/audit-records?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listAuditRecords:400
    Examples:
      | query                                                             |
      | filter[decision]=maybe                                            |
      | filter[reason]=bored                                              |
      | filter[outcome]=exploded                                          |
      | filter[client]=app_secret_client                                  |
      | filter[client]=Client%200                                         |
      | filter[from]=yesterday                                            |
      | filter[from]=2026-11-30T10:00:00Z&filter[to]=2026-11-30T09:00:00Z |
      | sort=principal                                                    |
      | filter[principal]=                                                |
      | filter[decision]=,                                                |
      | filter[to]=2026-11-30T09:00:00.0001Z                              |

  @operation:listAuditRecords:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/audit-records" on the gateway
    Then the response status is 401
    And the response matches the documented schema
