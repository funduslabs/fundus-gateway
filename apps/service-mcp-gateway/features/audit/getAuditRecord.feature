@platform
Feature: Get an audit record and why it was decided so
  One record with the explanation of its decision: the rule that applied,
  the permission evaluated, a summary and the next step ("why was this
  blocked?"). A call stopped by a kill switch or a blocked server is
  "stopped by an administrator", without the kill switch or its reason. Readable with `mcp-gateway.read_audit` only.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.use_kill_switch"

  Scenario Outline: The explanation names the rule, the permission and the next step
    Given the audit log of "acme" holds the record "record" with:
      """
      { "decision": "<decision>", "reason": "<reason>", "outcome": "<outcome>", "permission": "<permission>" }
      """
    When "ada" calls GET "/v1/audit-records/{record}" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response has the header "ETag"
    And the response value "/data/attributes/decision" is "<decision>"
    And the response value "/data/attributes/explanation/rule" is "<rule>"
    And the response value "/data/attributes/explanation/permission" is "<permission>"
    And the response value "/data/attributes/explanation/summary" matches "<summary>"
    And the response value "/data/attributes/explanation/nextStep" matches "<nextStep>"

    @operation:getAuditRecord:200
    Examples:
      | decision | reason             | outcome   | permission                   | rule               | summary                                     | nextStep                       |
      | denied   | permission_missing | denied    | mcp_gateway/tool#call        | permission_missing | lacks mcp_gateway/tool#call                 | mcp-gateway.manage_servers     |
      | observed | permission_missing | succeeded | mcp_gateway/tool#call        | observe_mode       | observe mode.*would have been denied        | mcp-gateway.approve_servers    |
      | denied   | stopped            | denied    | mcp_gateway/tool#call        | stopped            | stopped by an administrator                 | use_kill_switch.*approve_servers |
      | denied   | stopped            | denied    | mcp_gateway/gateway#admitted | stopped            | stopped by an administrator                 | use_kill_switch.*approve_servers |
      | denied   | awaiting_approval  | denied    | mcp_gateway/tool#call        | awaiting_approval  | awaits approval                             | mcp-gateway.approve_servers    |
      | denied   | connection_missing | denied    | mcp_gateway/tool#call        | connection_missing | not connected it                            | My connections                 |
      | denied   | server_unchecked   | denied    | mcp_gateway/tool#call        | server_unchecked   | has not reached the item's server           | reachable                      |
      | denied   | invalid_request    | denied    | mcp_gateway/tool#call        | invalid_request    | the request was invalid                     | Correct the request            |
      | denied   | input_refused      | denied    | mcp_gateway/tool#call        | input_refused      | asked the client for input                  | without asking for input       |
      | allowed  | granted            | timed_out | mcp_gateway/tool#call        | granted            | holds mcp_gateway/tool#call.*timed out      | .*                             |

  @operation:getAuditRecord:200
  Scenario: An allowed call has no next step
    Given the audit log of "acme" holds the record "record" with:
      """
      { "decision": "allowed", "reason": "granted", "outcome": "succeeded" }
      """
    When "ada" calls GET "/v1/audit-records/{record}" on "mcp-gateway"
    Then the response value "/data/attributes/explanation/rule" is "granted"
    And the response value "/data/attributes/explanation/nextStep" is "null"

  @operation:getAuditRecord:200 @operation:listAuditRecords:200
  Scenario: A call stopped by a kill switch is explained without the kill switch's reason
    Given "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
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
    And "bob" triggered the kill switch "searchSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Leaks confidential tickets." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    When "ada" calls GET "/v1/audit-records?filter[decision]=denied" on "mcp-gateway"
    Then the response lists 1 resource
    And I remember the response value "/data/0/id" as "record"
    When "ada" calls GET "/v1/audit-records/{record}" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/reason" is "stopped"
    And the response value "/data/attributes/explanation/rule" is "stopped"
    And the response value "/data/attributes/principal" matches "^psn_"
    And the response value "/data/relationships/tool/data/id" is "{jiraSearch}"
    And the response never holds "Leaks confidential tickets"
    And the response never holds "{bob}"

  @operation:getAuditRecord:403
  Scenario: Without mcp-gateway.read_audit a record is refused, as one that does not exist is
    Given the audit log of "acme" holds the record "record" with:
      """
      { "decision": "denied", "reason": "permission_missing", "outcome": "denied" }
      """
    When "bob" calls GET "/v1/audit-records/{record}" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema
    When "bob" calls GET "/v1/audit-records/0193a000-0000-7008-8000-000000abc001" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"

  Scenario Outline: A record that does not exist is not found
    When "ada" calls GET "/v1/audit-records/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"

    @operation:getAuditRecord:404
    Examples:
      | id                             |
      | 0193a000-0000-7008-8000-000000abc001 |
      | 0193a000-0000-7003-8000-000000abc001 |

  @operation:getAuditRecord:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/audit-records/0193a000-0000-7008-8000-000000abc001" on the gateway
    Then the response status is 401
    And the response matches the documented schema
