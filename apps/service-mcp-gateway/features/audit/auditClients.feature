@platform
Feature: The audit log tells MCP clients apart by a pseudonymous label
  Every MCP client of a tenant gets a label, "Client 1", "Client 2", …, in
  the order it first appeared in the audit log. Every audit reader sees the
  label in the list, the detail, the filter and both exports; in OCSF it is
  `src_endpoint.name`. The client's id and its registered name, free text
  that can name a person, are never shown: only an approved
  re-identification reveals the client behind a label.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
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
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "desktop" with the arguments '{}'
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "editor" with the arguments '{}'
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "desktop" with the arguments '{}'
    And the audit log of "acme" holds 3 records

  @operation:listAuditRecords:200 @operation:getAuditRecord:200
  Scenario: The list and the detail name each client by its label, never by its id
    When "ada" calls GET "/v1/audit-records?sort=startedAt" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/0/attributes/client" is "Client 1"
    And the response value "/data/1/attributes/client" is "Client 2"
    And the response value "/data/2/attributes/client" is "Client 1"
    And the response never holds "{desktop}"
    And the response never holds "{editor}"
    And I remember the response value "/data/1/id" as "editorCall"
    When "ada" calls GET "/v1/audit-records/{editorCall}" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/client" is "Client 2"
    And the response never holds "{editor}"

  @operation:listAuditRecords:200
  Scenario: The list is filtered by a client's label
    When "ada" calls GET "/v1/audit-records?filter[client]=Client%202" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/0/attributes/client" is "Client 2"
    And the response lists 1 resource
    When "ada" calls GET "/v1/audit-records?filter[client]=Client%201,Client%202" on "mcp-gateway"
    Then the response lists 3 resources

  @operation:listAuditRecords:400
  Scenario: A client is never filtered by its id
    When "ada" calls GET "/v1/audit-records?filter[client]={desktop}" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response value "/errors/0/source/parameter" is "filter[client]"
    And the response matches the documented schema

  @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: The JSON export names each client by its label
    When "ada" calls GET "/v1/audit-records/export?filter[from]=2000-01-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And the export holds 3 lines
    And line 1 of the export has the value "\"Client 1\"" at "/client"
    And line 2 of the export has the value "\"Client 2\"" at "/client"
    And line 3 of the export has the value "\"Client 1\"" at "/client"
    And line 1 of the export has no "clientId"
    And the response never holds "{desktop}"
    And the response never holds "{editor}"

  @operation:exportAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: The OCSF export names each client by its label as the source endpoint
    When "ada" calls GET "/v1/audit-records/export?format=ocsf&filter[from]=2000-01-01T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And every line of the export is a valid OCSF 1.10.0 API Activity event
    And line 1 of the export has the value "\"Client 1\"" at "/src_endpoint/name"
    And line 2 of the export has the value "\"Client 2\"" at "/src_endpoint/name"
    And line 3 of the export has the value "\"Client 1\"" at "/src_endpoint/name"
    And the response never holds "{desktop}"
    And the response never holds "{editor}"
