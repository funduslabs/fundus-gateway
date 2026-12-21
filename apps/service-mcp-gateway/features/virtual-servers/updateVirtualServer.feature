@platform
Feature: Update a virtual server
  Name, description and the selected tools of a virtual server change with
  `If-Match`; `tools` replaces the selection. A tool selected already may
  stay although its server is no longer available, and a tool added
  follows the rules of creation. The slug is immutable. One
  `mcp-gateway.virtual_server.updated` names the changed attributes.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "{jiraSearch}" } ] } } }
      """
    And I remember the response value "/data/id" as "virtualServer"
    And I remember the response header "etag" as "virtualServerEtag"

  @operation:updateVirtualServer:200 @event:mcp-gateway.virtual_server.updated
  Scenario: An administrator renames a virtual server and replaces its tools
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": {
        "name": "Knowledge", "tools": [ { "toolId": "{wikiRead}" } ] } } }
      """
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response value "/data/attributes/name" is "Knowledge"
    And the response value "/data/attributes/slug" is "support"
    And the response value "/data/attributes/tools/0/exposedName" is "wiki__read"
    And the response has no value "/data/attributes/tools/1"
    And I remember the response header "etag" as "newEtag"
    And the value "newEtag" differs from the value "virtualServerEtag"
    And the platform received the event "mcp-gateway.virtual_server.updated" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" },
        "data": { "virtualServerId": "{virtualServer}", "changedFields": ["name", "tools"] } }
      """

  @operation:updateVirtualServer:200
  Scenario: A change to nothing emits no event
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": {
        "name": "Support", "tools": [ { "toolId": "{jiraSearch}" } ] } } }
      """
    Then the response status is 200
    And the response header "etag" is "{virtualServerEtag}"
    And the outbox holds 0 events "mcp-gateway.virtual_server.updated" of "acme"

  @operation:updateVirtualServer:200 @operation:updateVirtualServer:422
  Scenario: A tool of a blocked server stays selected, but cannot be added again once taken out
    Given "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "status": "blocked" } } }
      """
    And "alice" calls GET "/v1/virtual-servers/{virtualServer}" on "mcp-gateway"
    And I remember the response header "etag" as "blockedEtag"
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{blockedEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": {
        "tools": [ { "toolId": "{jiraSearch}" }, { "toolId": "{wikiRead}" } ] } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/tools/0/isAvailable" is "false"
    And the response value "/data/attributes/tools/1/isAvailable" is "true"
    And I remember the response header "etag" as "bothEtag"
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{bothEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": { "tools": [ { "toolId": "{wikiRead}" } ] } } }
      """
    Then the response status is 200
    And I remember the response header "etag" as "wikiEtag"
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": {
        "tools": [ { "toolId": "{wikiRead}" }, { "toolId": "{jiraSearch}" } ] } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "tool_not_selectable"
    And the response value "/errors/0/source/pointer" is "/data/attributes/tools/1/toolId"
    And the response matches the documented schema

  @operation:updateVirtualServer:200 @operation:updateVirtualServer:409
  Scenario: A tool whose exposed name is selected already under a removed server's tool is a collision
    Given "alice" calls DELETE "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}"
    And "alice" registered the MCP server "jira" as "newJiraServer"
    And "alice" calls GET "/v1/servers/{newJiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "newJiraSearch"
    And "alice" calls GET "/v1/virtual-servers/{virtualServer}" on "mcp-gateway"
    And I remember the response header "etag" as "removedEtag"
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{removedEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": {
        "tools": [ { "toolId": "{jiraSearch}" }, { "toolId": "{newJiraSearch}" } ] } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "exposed_name_taken"
    And the response value "/errors/0/source/pointer" is "/data/attributes/tools/1/toolId"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.virtual_server.updated" of "acme"
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{removedEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": { "tools": [ { "toolId": "{newJiraSearch}" } ] } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/tools/0/toolId" is "{newJiraSearch}"
    And the response value "/data/attributes/tools/0/isAvailable" is "true"

  @operation:updateVirtualServer:400
  Scenario: The slug cannot be changed
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": { "slug": "helpdesk" } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

  @operation:updateVirtualServer:422
  Scenario: A document that names another virtual server is refused
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "0193a000-0000-7002-8000-000000000000", "attributes": { "name": "Other" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "validation_failed"
    And the response matches the documented schema

  @operation:updateVirtualServer:412 @event:mcp-gateway.virtual_server.updated
  Scenario: A change based on an old version is refused
    Given "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": { "description": "Changed" } } }
      """
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": { "name": "Late" } } }
      """
    Then the response status is 412
    And the response matches the documented schema
    And the outbox holds 1 event "mcp-gateway.virtual_server.updated" of "acme"

  @operation:updateVirtualServer:428
  Scenario: A change without If-Match is refused
    When "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": { "name": "Late" } } }
      """
    Then the response status is 428
    And the response matches the documented schema

  Scenario Outline: A virtual server that does not exist or may not be changed is not found
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls PATCH "/v1/virtual-servers/<id>" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "<id>", "attributes": { "name": "Taken over" } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.virtual_server.updated" of "acme"

    @operation:updateVirtualServer:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7002-8000-000000000000 |
      | bob    | {virtualServer}                |

  @operation:updateVirtualServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call PATCH "/v1/virtual-servers/{virtualServer}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
