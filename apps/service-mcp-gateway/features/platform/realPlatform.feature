@platform
Feature: The gateway behind the real platform
  These scenarios run against the published images of `service-platform`
  and `service-gateway` with their SpiceDB, not the fake platform: every
  organisation is a fresh tenant the operator creates, every person a user
  its owner creates and who signs in, every service account one the owner
  creates with an access token, every application one a user authorizes,
  and every call goes through
  `service-gateway` with the session or token, which the platform turns into
  the product's JWT. The platform answers every permission check, so the
  arrows of the gateway's schema fragment are tested as installed. Every
  tenant subscribes a recording webhook endpoint to the product's events, so
  the events the platform received are the ones it delivered.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"

  @operation:createGateway:409
  Scenario: Enabling the product provisions the tenant's gateway
    When "alice" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "gateway_exists"
    And the response matches the documented schema
    And SpiceDB has the relationship "mcp_gateway/gateway:{acme}#tenant@tenant:{acme}"

  @operation:callMcp:200
  Scenario: Nothing goes through while the product is not enabled for the organization
    Given an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the product is not enabled any more for the organization "acme"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the MCP server "jira" received no call
    Given the product is enabled again for the organization "acme"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

  @operation:getToolPermissionCheck:200
  Scenario: No grant or approval reaches across tenants in SpiceDB
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    And "erin" holds the permission "mcp-gateway.use"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "acmeServer"
    And "alice" calls GET "/v1/servers/{acmeServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "acmeTool"
    And "alice" granted the permission "aliceJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{acmeServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the relationship "mcp_gateway/tool:{acmeTool}#grantee@user:{erin}" exists
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={erin}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isAdmitted": false } } }
      """
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={alice}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"
    Given the relationship "mcp_gateway/server:{acmeServer}#approved@mcp_gateway/gateway:{globex}" exists
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={alice}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "false"

  @operation:getMe:200
  Scenario: A service account reaches the gateway with its access token
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "mcp-gateway.use"
    When "robot" calls GET "/v1/me" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/id" is "{robot}"
    And the response value "/data/attributes/principalType" is "service_account"
    And the response matches the documented schema

  @operation:callMcp:200 @operation:listAuditRecords:200
  Scenario: A person reaches the gateway through the OAuth applications they authorized
    Given "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "desktop" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "editor" with the arguments '{}'
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "desktop" with the arguments '{}'
    And "ada" calls GET "/v1/audit-records?sort=startedAt" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/0/attributes/client" is "Client 1"
    And the response value "/data/1/attributes/client" is "Client 2"
    And the response value "/data/2/attributes/client" is "Client 1"
    And the response never holds "{desktop}"
    And the response never holds "{editor}"

  @event:mcp-gateway.server.registered
  Scenario: The platform delivers the gateway's events to the tenant's webhook endpoints
    Given an MCP server "jira" with the tools "search"
    When "alice" registered the MCP server "jira" as "jiraServer"
    And the outbox of "acme" delivered everything
    Then the platform received the event "mcp-gateway.server.registered" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": { "serverId": "{jiraServer}" } }
      """
    And the platform received no event "mcp-gateway.server.deleted"
