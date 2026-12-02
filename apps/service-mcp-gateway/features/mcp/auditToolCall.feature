Feature: Every tool call leaves one audit record and one event
  Each `tools/call` that names a tool of the virtual server is recorded in
  `audit_record` and emits exactly one `FundusEvent`, written in one
  transaction: `mcp_gateway.tool_called` when it went through,
  `mcp_gateway.tool_denied` when it was refused, also before any upstream
  request (ADR 0002 §8, ADR 0003, ADR 0022). A person is named by a
  pseudonym (`psn_…`) in the record and as the event's actor, never by
  their user id; the event carries ids only, and reaches the platform
  through the outbox. Neither holds arguments or results. An unknown tool
  name is a protocol error, not a call, and is not recorded.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"
    And "alice" holds the permission "mcp_gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp_gateway.use"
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
    And I remember the response value "/data/id" as "support"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything

  Scenario: An allowed call is recorded under a pseudonym with one event
    When "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{"query": "salary of jane"}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the audit record of "acme" names "bob" by a pseudonym I remember as "bobPseudonym"
    And the audit record of "acme" has:
      """
      { "state": "final", "principalType": "user", "clientId": null,
        "virtualServerId": "{support}", "serverId": "{jiraServer}", "method": "tools/call",
        "itemType": "tool", "itemId": "{jiraSearch}", "exposedName": "jira__search", "upstreamName": "search",
        "decision": "allowed", "reason": "granted", "permission": "mcp_gateway/tool#call",
        "credentialKind": "none", "outcome": "succeeded", "errorCode": null, "upstreamError": false, "rounds": 1 }
      """
    And the outbox holds 1 event "mcp_gateway.tool_called" of "acme"
    And the outbox holds 0 events "mcp_gateway.tool_denied" of "acme"
    And the platform received the event "mcp_gateway.tool_called" with:
      """
      { "tenantId": "{acme}", "source": "fundus-mcp-gateway",
        "actor": { "type": "user", "id": "{bobPseudonym}", "pseudonymous": true },
        "data": { "virtualServerId": "{support}", "serverId": "{jiraServer}", "method": "tools/call",
          "itemType": "tool", "itemId": "{jiraSearch}", "exposedName": "jira__search",
          "decision": "allowed", "reason": "granted", "permission": "mcp_gateway/tool#call",
          "outcome": "succeeded" } }
      """
    And the audit records and the events of "acme" never name "bob"
    And the audit records and the events of "acme" never hold "salary of jane"
    And every call event the platform received for "acme" matches its contract and its audit record
    And the pseudonym keys of "acme" are kept apart by row-level security

  Scenario: A call refused for a missing permission is recorded with one event
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp_gateway.use"
    When "carol" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31001"
    And the audit record of "acme" names "carol" by a pseudonym I remember as "carolPseudonym"
    And the audit record of "acme" has:
      """
      { "state": "final", "itemId": "{jiraSearch}", "decision": "denied", "reason": "permission_missing",
        "permission": "mcp_gateway/tool#call", "outcome": "denied", "errorCode": -31001, "upstreamDurationMs": null }
      """
    And the outbox holds 1 event "mcp_gateway.tool_denied" of "acme"
    And the outbox holds 0 events "mcp_gateway.tool_called" of "acme"
    And the platform received the event "mcp_gateway.tool_denied" with:
      """
      { "actor": { "type": "user", "id": "{carolPseudonym}", "pseudonymous": true },
        "data": { "itemId": "{jiraSearch}", "decision": "denied", "reason": "permission_missing",
          "permission": "mcp_gateway/tool#call", "outcome": "denied", "errorCode": -31001 } }
      """
    And the audit records and the events of "acme" never name "carol"
    And every call event the platform received for "acme" matches its contract and its audit record
    And the MCP server "jira" received no call

  Scenario: A call to a tool of a blocked server is recorded with one event
    When "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "status": "blocked" } } }
      """
    And "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the audit record of "acme" has:
      """
      { "state": "final", "serverId": "{jiraServer}", "itemId": "{jiraSearch}", "decision": "denied",
        "reason": "stopped", "permission": "mcp_gateway/tool#call", "outcome": "denied", "errorCode": -31003 }
      """
    And the outbox holds 1 event "mcp_gateway.tool_denied" of "acme"
    And the platform received the event "mcp_gateway.tool_denied" with:
      """
      { "data": { "serverId": "{jiraServer}", "decision": "denied", "reason": "stopped", "errorCode": -31003 } }
      """
    And the audit records and the events of "acme" never name "bob"
    And the MCP server "jira" received no call

  Scenario: A call of a person stopped by the kill switch is recorded as refused at admission
    Given the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the audit record of "acme" has:
      """
      { "state": "final", "virtualServerId": "{support}", "serverId": "{jiraServer}", "itemId": "{jiraSearch}",
        "decision": "denied", "reason": "stopped", "permission": "mcp_gateway/gateway#admitted",
        "outcome": "denied", "errorCode": -31003 }
      """
    And the platform received the event "mcp_gateway.tool_denied" with:
      """
      { "data": { "virtualServerId": "{support}", "decision": "denied", "reason": "stopped",
        "permission": "mcp_gateway/gateway#admitted", "errorCode": -31003 } }
      """
    And the audit records and the events of "acme" never name "bob"

  Scenario: A call to a tool stopped by its kill switch is recorded as stopped, without the kill switch's reason
    Given "kim" is a user of "acme"
    And "kim" holds the permission "mcp_gateway.use"
    And "kim" holds the permission "mcp_gateway.use_kill_switch"
    And "kim" triggered the kill switch "searchSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Leaks confidential tickets." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    When "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the audit record of "acme" has:
      """
      { "state": "final", "serverId": "{jiraServer}", "itemId": "{jiraSearch}", "decision": "denied",
        "reason": "stopped", "permission": "mcp_gateway/tool#call", "outcome": "denied", "errorCode": -31003 }
      """
    And the outbox holds 1 event "mcp_gateway.tool_denied" of "acme"
    And the platform received the event "mcp_gateway.tool_denied" with:
      """
      { "data": { "serverId": "{jiraServer}", "itemId": "{jiraSearch}", "decision": "denied", "reason": "stopped",
        "permission": "mcp_gateway/tool#call", "errorCode": -31003 } }
      """
    And the audit records and the events of "acme" never hold "Leaks confidential tickets"
    And the audit records and the events of "acme" never name "bob"
    And the MCP server "jira" received no call

  Scenario: A call of a person stopped through the kill-switch API is recorded as refused at admission
    Given "kim" is a user of "acme"
    And "kim" holds the permission "mcp_gateway.use"
    And "kim" holds the permission "mcp_gateway.use_kill_switch"
    And "kim" triggered the kill switch "bobSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Runaway agent on his token.",
        "person": { "type": "user", "id": "{bob}" } } } }
      """
    When "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the audit record of "acme" has:
      """
      { "state": "final", "itemId": "{jiraSearch}", "decision": "denied", "reason": "stopped",
        "permission": "mcp_gateway/gateway#admitted", "outcome": "denied", "errorCode": -31003 }
      """
    And the outbox holds 1 event "mcp_gateway.tool_denied" of "acme"
    And the audit records and the events of "acme" never hold "Runaway agent"
    And the audit records and the events of "acme" never name "bob"

  Scenario: Arguments outside the input schema are a refused call, without the arguments
    Given an MCP server "crm" with the tool:
      """
      { "name": "get_account", "inputSchema": { "type": "object", "required": ["id"],
        "properties": { "id": { "type": "string" } } } }
      """
    And "alice" registered the MCP server "crm" as "crmServer"
    And "alice" calls GET "/v1/servers/{crmServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "crmAccount"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Sales", "slug": "sales", "tools": [ { "toolId": "{crmAccount}" } ] } } }
      """
    And "alice" granted the permission "bobAccount" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{crmAccount}" } } } } }
      """
    And the outbox of "acme" delivered everything
    When "bob" calls the MCP tool "crm__get_account" at "/mcp/sales" on "mcp-gateway" with the arguments '{"id": 7, "note": "secret-argument"}'
    Then the response value "/error/data/reason" is "invalid_arguments"
    And the audit record of "acme" has:
      """
      { "itemId": "{crmAccount}", "decision": "denied", "reason": "invalid_request",
        "permission": "mcp_gateway/tool#call", "outcome": "denied", "errorCode": -32602 }
      """
    And the outbox holds 1 event "mcp_gateway.tool_denied" of "acme"
    And the audit records and the events of "acme" never hold "secret-argument"

  Scenario: A call the upstream server fails keeps its decision and records the failure
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "error": { "code": -32001, "message": "Rate limited." } }
      """
    When "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "-32001" at "/error/code"
    And the audit record of "acme" has:
      """
      { "state": "final", "decision": "allowed", "reason": "granted", "outcome": "failed",
        "errorCode": -32001, "upstreamError": true }
      """
    And the outbox holds 1 event "mcp_gateway.tool_called" of "acme"

  Scenario: A call that times out upstream is recorded as timed out
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "delayMs": 4000 }
      """
    When "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "-31005" at "/error/code"
    And the audit record of "acme" has:
      """
      { "decision": "allowed", "outcome": "timed_out", "errorCode": -31005, "upstreamError": false }
      """
    And the outbox holds 1 event "mcp_gateway.tool_called" of "acme"

  Scenario: A call whose client goes away is recorded as cancelled
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "stream": true, "delayMs": 2500 }
      """
    When "bob" starts calling the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway"
    And the MCP server "jira" has received a call
    And the client of the call in the background goes away
    Then the MCP server "jira" saw a call closed before its answer
    And the outbox of "acme" delivered everything
    And the audit record of "acme" has:
      """
      { "state": "final", "decision": "allowed", "outcome": "cancelled", "errorCode": null }
      """
    And the outbox holds 1 event "mcp_gateway.tool_called" of "acme"

  Scenario: A service account is named by its id, with the application acting for it
    Given "agent" is a service account of "acme"
    And "agent" holds the permission "mcp_gateway.use"
    And "alice" granted the permission "agentSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    When "agent" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the audit record of "acme" names the service account "agent"
    And the platform received the event "mcp_gateway.tool_called" with:
      """
      { "actor": { "type": "service_account", "id": "{agent}" }, "data": { "decision": "allowed", "outcome": "succeeded" } }
      """
    And every call event the platform received for "acme" matches its contract and its audit record

  Scenario: A record left in flight by a lost replica is finalised as unknown with its event
    When the call record "stale" of "acme" was left in flight an hour ago
    Then the sweeper finalises the call record "stale" of "acme" as unknown
    And the outbox holds 1 event "mcp_gateway.tool_called" of "acme"
    And the platform received the event "mcp_gateway.tool_called" with:
      """
      { "data": { "auditRecordId": "{stale}", "decision": "allowed", "outcome": "unknown" } }
      """

  Scenario: A person keeps one pseudonym across calls
    When "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    And "bob" calls the MCP tool "jira__search" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the audit log of "acme" holds 2 records
    And every audit record of "acme" names "bob" by the same pseudonym
    And the outbox holds 2 events "mcp_gateway.tool_called" of "acme"

  Scenario: An unknown tool is a protocol error and not recorded
    When "bob" calls the MCP tool "jira__delete_everything" at "/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/data/reason" is "unknown_tool"
    And the audit log of "acme" holds 0 records
    And the outbox holds 0 events "mcp_gateway.tool_denied" of "acme"
