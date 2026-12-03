Feature: Count what is stopped
  For the console's "Is anything stopped?": the kill switches in effect,
  per scope with the newest of servers and tools, for a caller with
  `mcp_gateway.use_kill_switch`, and the blocked servers for a caller who
  may read servers. A part the caller may not read is `null`; kill
  switches of a person are only counted and no reason is shown
  (ADR 0023, ADR 0031 §5).

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"
    And "alice" holds the permission "mcp_gateway.approve_servers"
    And "kim" is a user of "acme"
    And "kim" holds the permission "mcp_gateway.use"
    And "kim" holds the permission "mcp_gateway.use_kill_switch"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp_gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And an MCP server "wiki" with the tools "read_page"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiApproval"
    And "alice" calls POST "/v1/approvals/{wikiApproval}/approve" on "mcp-gateway"
    And "alice" calls GET "/v1/servers/{wikiServer}" on "mcp-gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "servers", "id": "{wikiServer}", "attributes": { "status": "blocked" } } }
      """
    And the outbox of "acme" delivered everything
    And "kim" triggered the kill switch "toolSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Deletes issues for Bob." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And "kim" triggered the kill switch "personSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Runaway requests.", "person": { "type": "user", "id": "{bob}" } } } }
      """

  Scenario: An administrator sees the kill switches in effect and the blocked servers
    When "kim" calls GET "/v1/overview/stopped" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response value "/data/type" is "stopped-overviews"
    And the response value "/data/id" is "{acme}"
    And the response body contains:
      """
      { "data": { "attributes": {
        "killSwitches": { "servers": 0, "tools": 1, "persons": 1, "latest": [
          { "killSwitchId": "{toolSwitch}", "scope": "tool", "status": "active", "serverId": "{jiraServer}",
            "serverName": "The jira server", "toolId": "{jiraSearch}", "toolName": "search" } ] },
        "blockedServers": { "count": 1, "latest": [ { "serverId": "{wikiServer}", "serverName": "The wiki server" } ] } } } }
      """
    And the response does not contain "{bob}"
    And the response does not contain "{personSwitch}"
    And the response does not contain "Bob"

  Scenario: A released kill switch no longer counts
    Given "kim" calls POST "/v1/kill-switches/{toolSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Fixed upstream." } }
      """
    And the outbox of "acme" delivered everything
    When "kim" calls GET "/v1/overview/stopped" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/killSwitches/tools" is "0"
    And the response value "/data/attributes/killSwitches/latest" is "[]"
    And the response value "/data/attributes/killSwitches/persons" is "1"

  Scenario: An approver sees the blocked servers but not the kill switches
    When "alice" calls GET "/v1/overview/stopped" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/killSwitches" is "null"
    And the response value "/data/attributes/blockedServers/count" is "1"

  Scenario: A caller without a console permission sees no part
    When "bob" calls GET "/v1/overview/stopped" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/killSwitches" is "null"
    And the response value "/data/attributes/blockedServers" is "null"

  Scenario: Another organization's stops are not counted
    Given the organization "globex" holds a license of "mcp-gateway"
    And "gil" is a user of "globex"
    And "gil" holds the permission "mcp_gateway.use"
    And "gil" holds the permission "mcp_gateway.use_kill_switch"
    When "gil" calls GET "/v1/overview/stopped" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/killSwitches/tools" is "0"
    And the response value "/data/attributes/killSwitches/persons" is "0"
    And the response value "/data/attributes/blockedServers/count" is "0"
    And the response does not contain "{jiraServer}"

  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/overview/stopped" on the gateway
    Then the response status is 401
    And the response matches the documented schema
