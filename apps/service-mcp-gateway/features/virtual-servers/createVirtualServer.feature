@platform
Feature: Create a virtual server
  A virtual server bundles tools of several approved servers under one MCP
  URL, `/api/mcp-gateway/v1/mcp/{slug}`. Every tool keeps the exposed name of its server, so
  tools of different servers never collide. The virtual server, its tools
  and `mcp-gateway.virtual_server.created` are written in one tenant
  transaction; it is no SpiceDB object. The event leaves the gateway in the
  plain envelope, and fundus-platform 0.2 receives it under its earlier type,
  `mcp_gateway.virtual_server_created`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "create_issue, search"
    And an MCP server "servicenow" with the tools "create_issue"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" registered the MCP server "servicenow" as "snowServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraCreate"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And "alice" calls GET "/v1/servers/{snowServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "snowCreate"

  @smoke @operation:createVirtualServer:201 @event:mcp-gateway.virtual_server.created
  Scenario: An administrator bundles tools of two servers with the same name, and they do not collide
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Support desk", "slug": "support", "description": "Tickets in both systems",
        "tools": [ { "toolId": "{snowCreate}" }, { "toolId": "{jiraCreate}" } ] } } }
      """
    Then the response status is 201
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response matches the documented schema
    And the response value "/data/type" is "virtual-servers"
    And the response value "/data/attributes/slug" is "support"
    And the response value "/data/attributes/name" is "Support desk"
    And the response value "/data/attributes/tools/0/exposedName" is "jira__create_issue"
    And the response value "/data/attributes/tools/0/name" is "create_issue"
    And the response value "/data/attributes/tools/0/serverId" is "{jiraServer}"
    And the response value "/data/attributes/tools/0/isAvailable" is "true"
    And the response value "/data/attributes/tools/1/exposedName" is "servicenow__create_issue"
    And the response value "/data/attributes/tools/1/toolId" is "{snowCreate}"
    And I remember the response value "/data/id" as "virtualServer"
    And the last event "mcp-gateway.virtual_server.created" of "acme" in the outbox is the plain envelope with:
      """
      { "type": "mcp-gateway.virtual_server.created", "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" },
        "data": { "virtualServerId": "{virtualServer}" } }
      """
    And the platform received the event "mcp-gateway.virtual_server.created" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": { "virtualServerId": "{virtualServer}" } }
      """

  @operation:createVirtualServer:201
  Scenario: A virtual server starts without tools
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Empty", "slug": "empty" } } }
      """
    Then the response status is 201
    And the response value "/data/attributes/description" is ""
    And the response has no value "/data/attributes/tools/0"

  @operation:createVirtualServer:201 @event:mcp-gateway.virtual_server.created
  Scenario: A retry with the same Idempotency-Key creates the virtual server once
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with the header "Idempotency-Key" "create-support" and:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support" } } }
      """
    Then the response status is 201
    And I remember the response value "/data/id" as "first"
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with the header "Idempotency-Key" "create-support" and:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support" } } }
      """
    Then the response status is 201
    And the response value "/data/id" is "{first}"
    And the outbox holds 1 event "mcp-gateway.virtual_server.created" of "acme"

  @operation:createVirtualServer:409 @event:mcp-gateway.virtual_server.created
  Scenario: A slug is unique in the tenant
    Given "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support" } } }
      """
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Other support", "slug": "support" } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "virtual_server_slug_taken"
    And the response value "/errors/0/source/pointer" is "/data/attributes/slug"
    And the response matches the documented schema
    And the outbox holds 1 event "mcp-gateway.virtual_server.created" of "acme"

  Scenario Outline: Only tools of approved servers can be selected
    Given an MCP server "wiki" with the tools "read"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.manage_servers"
    And "bob" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And "alice" calls PATCH "/v1/servers/{snowServer}" on "mcp-gateway" with the header "If-Match" "{snowServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{snowServer}", "attributes": { "status": "blocked" } } }
      """
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "{jiraSearch}" }, { "toolId": "<tool>" } ] } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "tool_not_selectable"
    And the response value "/errors/0/source/pointer" is "/data/attributes/tools/1/toolId"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.virtual_server.created" of "acme"

    @operation:createVirtualServer:422
    Examples:
      | tool                           |
      | {wikiRead}                     |
      | {snowCreate}                   |
      | 0193a000-0000-7003-8000-000000000000 |

  @operation:createVirtualServer:422
  Scenario: A refused tool rolls back the virtual server written before it
    The virtual server is inserted before its tools are checked; the refusal
    rolls the transaction back, so no virtual server is left and its slug is free.
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "0193a000-0000-7003-8000-000000000000" } ] } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "tool_not_selectable"
    When "alice" calls GET "/v1/virtual-servers" on "mcp-gateway"
    Then the response status is 200
    And the response has no value "/data/0"
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support" } } }
      """
    Then the response status is 201
    And the outbox holds 1 event "mcp-gateway.virtual_server.created" of "acme"

  @operation:createVirtualServer:403
  Scenario: Without mcp-gateway.manage_servers nothing is created
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.approve_servers"
    When "dave" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.virtual_server.created" of "acme"

  Scenario Outline: An invalid document is refused
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": <attributes> } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response value "/errors/0/source/pointer" is "<pointer>"
    And the response matches the documented schema

    @operation:createVirtualServer:400
    Examples:
      | attributes                                                                                       | pointer                           |
      | { "name": "Support", "slug": "Support" }                                                         | /data/attributes/slug             |
      | { "name": "Support", "slug": "support/x" }                                                       | /data/attributes/slug             |
      | { "name": " ", "slug": "support" }                                                               | /data/attributes/name             |
      | { "name": "Support", "slug": "support", "tools": [ { "toolId": "srv_1" } ] }                     | /data/attributes/tools/0/toolId   |
      | { "name": "Support", "slug": "support", "tools": [ { "toolId": "{jiraSearch}" }, { "toolId": "{jiraSearch}" } ] } | /data/attributes/tools/1/toolId |
      | { "name": "Support", "slug": "support", "tools": [ { "toolId": "{jiraSearch}", "exposedName": "x" } ] } | /data/attributes/tools/0 |
      | { "name": "Support" }                                                                            | /data/attributes/slug             |
      | { "name": "Sup\u0000port", "slug": "support" }                                                   | /data/attributes/name             |
      | { "name": "Support", "slug": "support", "description": "\u0000" }                                | /data/attributes/description      |

  @operation:createVirtualServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/virtual-servers" on the gateway
    Then the response status is 401
    And the response matches the documented schema
