@platform
Feature: A person calls a tool from the console, with their browser session
  A page of the console can speak MCP to `callMcp` itself, without an MCP
  client. The session takes the way of every other request of the console:
  `service-gateway` refuses a request of another origin before it looks at
  the session, and exchanges the cookie for the JWT. From there it is the
  call path of every MCP client, with the person's own permissions, and the
  audit log shows it with the client "Console".

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" holds the permission "mcp-gateway.use_kill_switch"
    And "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """

  @operation:callMcp:200 @operation:listAuditRecords:200 @operation:getAuditRecord:200 @operation:exportAuditRecords:200
  Scenario: The audit log names the person by a pseudonym and the console as the client, everywhere
    Given "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "desktop" with the arguments '{}'
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And every audit record of "acme" names "bob" by the same pseudonym
    And the latest audit record of "acme" has:
      """
      { "state": "final", "principalType": "user", "clientId": "platform", "clientNumber": null,
        "decision": "allowed", "reason": "granted", "outcome": "succeeded" }
      """
    When "ada" calls GET "/v1/audit-records?filter[client]=Console" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists 1 resource
    And the response value "/data/0/attributes/client" is "Console"
    And the response does not contain "{bob}"
    And I remember the response value "/data/0/id" as "consoleCall"
    When "ada" calls GET "/v1/audit-records/{consoleCall}" on "mcp-gateway"
    Then the response value "/data/attributes/client" is "Console"
    When "ada" calls GET "/v1/audit-records?filter[client]=Console,Client%201" on "mcp-gateway"
    Then the response lists 2 resources
    When "ada" calls GET "/v1/audit-records?filter[client]=console" on "mcp-gateway"
    Then the response status is 400
    When "ada" calls GET "/v1/audit-records/export?filter[from]=2000-01-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then line 1 of the export has the value "\"Client 1\"" at "/client"
    And line 2 of the export has the value "\"Console\"" at "/client"
    And line 2 of the export has no "clientId"
    When "ada" calls GET "/v1/audit-records/export?format=ocsf&filter[from]=2000-01-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then every line of the export is a valid OCSF 1.10.0 API Activity event
    And line 2 of the export has the value "\"Console\"" at "/src_endpoint/name"

  Scenario: A request of another origin is refused by service-gateway, before the session counts
    # The MCP gateway checks the Origin too, but answers JSON-RPC (origin_forbidden): this code is service-gateway's.
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And the service for demos created the demo "demo" with the invented owner "helene"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and the header "Origin" "https://attacker.example"
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and the header "Origin" "{globexOrigin}"
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and the header "Origin" "{demoOrigin}"
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and the header "Origin" "null"
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and without the header "Origin"
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and the headers "Origin" "https://attacker.example" and "Authorization" "Bearer foat_somebody"
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    And the MCP server "jira" received no call
    And the audit log of "acme" holds 0 records

  @operation:callMcp:415
  Scenario Outline: What a form of another page could send is no MCP message
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and the header "Content-Type" "<type>"
    Then the response status is 415
    And the response value "/error/data/reason" is "unsupported_media_type"
    And the response matches the documented schema
    And the MCP server "jira" received no call
    And the audit log of "acme" holds 0 records

    Examples:
      | type                              |
      | text/plain                        |
      | application/x-www-form-urlencoded |
      | multipart/form-data; boundary=x   |

  Scenario: A message without a media type is no MCP message
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}' and without the header "Content-Type"
    Then the response status is 415
    And the MCP server "jira" received no call
    And the audit log of "acme" holds 0 records

  @operation:callMcp:200
  Scenario: Neither a service account nor an invented person of a demo is taken for the console
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "mcp-gateway.use"
    When "robot" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the latest audit record of "acme" has:
      """
      { "principalType": "service_account", "clientId": null, "clientNumber": null }
      """
    Given the service for demos created the demo "demo" with the invented owner "helene"
    And an MCP server "tickets" with the tools "search"
    And "helene" registered the MCP server "tickets" as "ticketsServer"
    And "helene" switched observe mode of "{ticketsServer}" "on"
    And "helene" created the virtual server "cases" with every tool of "{ticketsServer}"
    When "helene" calls the MCP tool "tickets__search" at "/v1/mcp/cases" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the latest audit record of "demo" has:
      """
      { "principalType": "user", "clientNumber": 1 }
      """

  @operation:callMcp:200
  Scenario: A missing grant refuses the call, and observe mode lets it through as a would-be denial
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31001"
    And the MCP server "jira" received no call
    And the latest audit record of "acme" has:
      """
      { "clientId": "platform", "decision": "denied", "reason": "permission_missing", "outcome": "denied" }
      """
    Given "alice" switched observe mode of "{jiraServer}" "on"
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the latest audit record of "acme" has:
      """
      { "clientId": "platform", "decision": "observed", "reason": "permission_missing", "outcome": "succeeded" }
      """

  @operation:callMcp:200
  Scenario: A server that lost its approval and a kill switch refuse the call
    Given "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "status": "blocked" } } }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the MCP server "jira" received no call
    And the latest audit record of "acme" has:
      """
      { "clientId": "platform", "decision": "denied", "reason": "stopped", "outcome": "denied" }
      """

  @operation:callMcp:200
  Scenario: A tool whose changed definition waits for approval, and a person who was stopped
    Given the MCP server "jira" now lists the tools "" and the tool:
      """
      { "name": "search", "description": "Another text.", "inputSchema": { "type": "object" } }
      """
    When "alice" waits until GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway" has the value "changed" at "/data/0/attributes/status"
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the MCP server "jira" received no call
    And the latest audit record of "acme" has:
      """
      { "clientId": "platform", "decision": "denied", "reason": "awaiting_approval", "outcome": "denied" }
      """
    Given "alice" triggered the kill switch "bobSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Lost laptop.",
        "person": { "type": "user", "id": "{bob}" } } } }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the MCP server "jira" received no call
    And the latest audit record of "acme" has:
      """
      { "clientId": "platform", "decision": "denied", "reason": "stopped", "permission": "mcp_gateway/gateway#admitted" }
      """
