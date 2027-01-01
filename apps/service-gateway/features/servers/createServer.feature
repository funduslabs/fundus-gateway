Feature: Register a remote MCP server
  The platform team offers approved MCP servers centrally. Registering one
  discovers its tools through the upstream client before anything is
  stored, then writes the server, a snapshot of every tool definition,
  `gateway.server.registered` and the creation of their SpiceDB objects
  in one tenant transaction. A new server
  waits for approval; a server that wants a credential the gateway does
  not have yet waits for its discovery.

  Background:
    Given the product "gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "gateway.use"
    And "alice" holds the permission "gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "gateway"
    And an MCP server "jira" with the tools "search, create_issue"

  @smoke @operation:createServer:201 @operation:listServerTools:200 @event:gateway.server.registered
  Scenario: An administrator registers a server, and the gateway discovers its tools
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "description": "Issues of the platform team", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response matches the documented schema
    And the response value "/data/type" is "servers"
    And the response value "/data/attributes/name" is "Jira"
    And the response value "/data/attributes/prefix" is "jira"
    And the response value "/data/attributes/owner/id" is "{alice}"
    And the response value "/data/attributes/status" is "pending_approval"
    And the response value "/data/attributes/discoveryNextStep" is "null"
    And the response value "/data/attributes/discoveredAt" matches "^\d{4}-"
    And I remember the response value "/data/id" as "server"
    And SpiceDB has the relationship "gateway/server:{server}#tenant@tenant:{acme}"
    And SpiceDB has the relationship "gateway/server:{server}#gateway@gateway/gateway:{acme}"
    And the platform received the event "gateway.server.registered" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": { "serverId": "{server}" } }
      """
    And the MCP server "jira" received 1 request
    When "alice" calls GET "/v1/servers/{server}/tools" on "gateway"
    Then the response lists 2 resources
    And the response value "/data/0/attributes/exposedName" is "jira__create_issue"
    And the response value "/data/1/attributes/exposedName" is "jira__search"

  @operation:createServer:201
  Scenario: A server of an earlier MCP version is discovered after an initialize
    Given an MCP server "wiki" speaking MCP "2025-06-18" with the tools "lookup"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Wiki", "url": "{wiki}", "prefix": "wiki",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And the response value "/data/attributes/status" is "pending_approval"
    And the MCP server "wiki" received the requests "tools/list, initialize, notifications/initialized, tools/list"
    And I remember the response value "/data/id" as "server"
    When "alice" calls GET "/v1/servers/{server}/tools" on "gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/exposedName" is "wiki__lookup"

  @operation:createServer:201 @operation:listApprovals:200
  Scenario: A new server waits for an approver in its approval request
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response value "/data/attributes/status" is "pending_approval"
    And I remember the response value "/data/id" as "server"
    And the platform received no event "gateway.server.approved"
    And SpiceDB has no relationship "gateway/server:{server}#approved@gateway/gateway:{acme}"
    When "alice" calls GET "/v1/approvals?filter[subject]={server}" on "gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/status" is "pending"
    And the response value "/data/0/attributes/requester/id" is "{alice}"

  @operation:createServer:201 @operation:listApprovals:200 @operation:listServerTools:200
  @event:gateway.server.approved
  Scenario: A principal who may also approve gets the server approved on registration
    Given "alice" holds the permission "gateway.approve_servers"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "approved"
    And I remember the response value "/data/id" as "server"
    And SpiceDB has the relationship "gateway/server:{server}#approved@gateway/gateway:{acme}"
    When "alice" calls GET "/v1/approvals?filter[subject]={server}" on "gateway"
    Then the response value "/data/0/attributes/status" is "approved"
    And the response value "/data/0/attributes/decisions/0/isByRequester" is "true"
    And I remember the response value "/data/0/id" as "approval"
    And the platform received the event "gateway.server.approved" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" },
        "data": { "serverId": "{server}", "approvalId": "{approval}", "isSelfApproved": true } }
      """
    When "alice" calls GET "/v1/servers/{server}/tools" on "gateway"
    Then I remember the response value "/data/0/id" as "tool"
    And SpiceDB has the relationship "gateway/tool:{tool}#approved@gateway/gateway:{acme}"

  @operation:createServer:201
  Scenario: A team owns a server
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "team", "id": "0193a000-0000-7000-8000-000000000011" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And the response value "/data/attributes/owner/type" is "team"
    And the response value "/data/attributes/description" is ""

  @operation:createServer:201 @event:gateway.server.registered
  Scenario: A retry with the same Idempotency-Key registers the server once
    When "alice" calls POST "/v1/servers" on "gateway" with the header "Idempotency-Key" "register-jira" and:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And I remember the response value "/data/id" as "first"
    When "alice" calls POST "/v1/servers" on "gateway" with the header "Idempotency-Key" "register-jira" and:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And the response value "/data/id" is "{first}"
    And the outbox holds 1 event "gateway.server.registered" of "acme"
    And the MCP server "jira" received 1 request

  Scenario Outline: A server that wants a credential the gateway does not have yet waits for its discovery
    Given an MCP server "vault" that wants a token and has the tools "read"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Vault", "url": "{vault}", "prefix": "vault",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "<mode>" } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "<next step>"
    And the response value "/data/attributes/discoveredAt" is "null"
    And I remember the response value "/data/id" as "server"
    And the platform received the event "gateway.server.registered"
    When "alice" calls GET "/v1/servers/{server}/tools" on "gateway"
    Then the response lists 0 resources

    @operation:createServer:201 @operation:listServerTools:200 @event:gateway.server.registered
    Examples:
      | mode             | next step             |
      | oauth_per_person | connect_account       |
      | secret_reference | configure_credentials |

  @operation:createServer:422
  Scenario: A server that wants a credential cannot be registered without one
    Given an MCP server "vault" that wants a token and has the tools "read"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Vault", "url": "{vault}", "prefix": "vault",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/source/pointer" is "/data/attributes/url"
    And the response matches the documented schema
    And the outbox holds 0 events "gateway.server.registered" of "acme"

  Scenario Outline: A server that does not list its tools is not registered
    Given an MCP server "broken" that refuses to list its tools
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Broken", "url": "<url>", "prefix": "broken",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/detail" matches "<reason>"
    And the response does not contain "Internal error"
    And the outbox holds 0 events "gateway.server.registered" of "acme"

    @operation:createServer:422
    Examples:
      | url                   | reason               |
      | {broken}              | upstream_rpc_error   |
      | http://127.0.0.1:1/mcp | upstream_unreachable |

  @operation:createServer:201 @operation:listServerTools:200
  Scenario: Every page of a tool list is read, each with the protocol headers
    Given an MCP server "paged" that lists 2 tools per page of the tools "a, b, c, d, e"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Paged", "url": "{paged}", "prefix": "paged",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And I remember the response value "/data/id" as "server"
    And the MCP server "paged" received the requests "tools/list, tools/list, tools/list"
    And request 1 to the MCP server "paged" has the header "Accept" "application/json, text/event-stream"
    And request 1 to the MCP server "paged" has the header "Content-Type" "application/json"
    And request 1 to the MCP server "paged" has the header "MCP-Protocol-Version" "2026-07-28"
    And request 1 to the MCP server "paged" has the header "Mcp-Method" "tools/list"
    And request 2 to the MCP server "paged" has the value "2" at "/params/cursor"
    And request 3 to the MCP server "paged" has the value "4" at "/params/cursor"
    When "alice" calls GET "/v1/servers/{server}/tools" on "gateway"
    Then the response lists 5 resources

  Scenario Outline: A tool list that is too long, too large, too slow or malformed is refused
    Given an MCP server "broken" <list>
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Broken", "url": "{broken}", "prefix": "broken",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/detail" matches "<reason>"
    And the outbox holds 0 events "gateway.server.registered" of "acme"

    @operation:createServer:422
    Examples:
      | list                                                                              | reason                      |
      | that lists 101 tools on as many pages                                             | upstream_protocol_error     |
      | that lists 1 tool per page of the tools "a, b, c" each described in 4000000 bytes | upstream_response_too_large |
      | that answers its tool list after 4000 ms with the tools "a"                       | upstream_timed_out          |
      | with the tools "a, a"                                                             | upstream_protocol_error     |
      | that lists 1 tool per page of the tools "a, a"                                    | upstream_protocol_error     |

  @operation:createServer:422
  Scenario Outline: A tool definition the gateway cannot pin is refused
    Given an MCP server "broken" with the tool:
      """
      <definition>
      """
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Broken", "url": "{broken}", "prefix": "broken",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/detail" matches "<reason>"

    Examples:
      | definition                                                                              | reason                   |
      | { "name": "a" }                                                                         | upstream_protocol_error  |
      | { "name": "a", "inputSchema": { "type": "object" }, "__proto__": { "hidden": "text" } } | upstream_tool_unstorable |
      | { "name": "a", "inputSchema": { "type": "object", "__proto__": {} } }                   | upstream_tool_unstorable |

  Scenario Outline: A redirect within the server's origin is followed
    Given the MCP server "jira" redirects the next 3 requests with <status> to "/mcp"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 201
    And the MCP server "jira" received 4 requests
    And the MCP server "jira" was called only through the way out, for "acme"

    @operation:createServer:201
    Examples:
      | status |
      | 307    |
      | 308    |

  Scenario Outline: Any other redirect is refused, and its target is not called
    Given an MCP server "other" with the tools "search"
    And the MCP server "jira" redirects the next <count> requests with <status> to "<location>"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/detail" matches "upstream_redirect_refused"
    And the MCP server "jira" received <requests> requests
    And the MCP server "other" received 0 requests

    @operation:createServer:422
    Examples:
      | count | status | location                                  | requests |
      | 1     | 302    | /mcp                                      | 1        |
      | 1     | 307    | {other}                                   | 1        |
      | 1     | 307    | http://user:pass@127.0.0.1:{jiraPort}/mcp | 1        |
      | 1     | 307    | blob:{jira}                               | 1        |
      | 4     | 307    | /mcp                                      | 4        |

  @operation:createServer:422
  Scenario: Plain HTTP is refused unless the operator allows it
    Given a second gateway with the upstream settings '{ "isHttpAllowed": false }', which takes the direct calls
    When "alice" calls POST "/api/gateway/v1/servers" on the gateway directly with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "server_url_refused"
    And the response value "/errors/0/detail" matches "upstream_url_refused"
    And the MCP server "jira" received 0 requests

  Scenario Outline: The gateway does not call a URL it may not reach
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Metadata", "url": "<url>", "prefix": "metadata",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "server_url_refused"
    And the response value "/errors/0/detail" matches "<reason>"
    And the response matches the documented schema
    And the outbox holds 0 events "gateway.server.registered" of "acme"

    @operation:createServer:422
    Examples:
      | url                                  | reason                     |
      | http://169.254.169.254/latest/mcp    | upstream_address_forbidden |
      | https://blocked.example.com/mcp      | upstream_address_forbidden |
      | ftp://jira.example.com/mcp           | upstream_url_refused       |
      | https://user:secret@example.com/mcp  | upstream_url_refused       |

  @operation:createServer:409
  Scenario: A prefix is used once per tenant
    Given "alice" registered the MCP server "jira" as "server"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Another Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "server_prefix_taken"
    And the response matches the documented schema
    And the MCP server "jira" received 1 request

  @operation:createServer:409
  Scenario: A server is registered only after the tenant's gateway is provisioned
    Given the product "gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    And "erin" holds the permission "gateway.use"
    And "erin" holds the permission "gateway.manage_servers"
    When "erin" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{erin}" }, "credentialMode": "none" } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "gateway_not_provisioned"
    And the MCP server "jira" received 0 requests

  Scenario Outline: An invalid document is refused before anything is called
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "<prefix>",
        "owner": { "type": "<owner type>", "id": "{alice}" }, "credentialMode": "<mode>" } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And the MCP server "jira" received 0 requests

    @operation:createServer:400
    Examples:
      | prefix     | owner type | mode   |
      | Jira       | user       | none   |
      | jira__x    | user       | none   |
      | jira       | user       | static |

  Scenario Outline: A URL that is no URL or has a query is refused, since credentials never go into the URL
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "<url>", "prefix": "jira",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/data/attributes/url"
    And the MCP server "jira" received 0 requests

    @operation:createServer:400
    Examples:
      | url                   |
      | {jira}?api_key=secret |
      | {jira}?               |
      | not a url             |

  @operation:createServer:403
  Scenario: Without manage_servers no server is registered
    Given "bob" is a user of "acme"
    And "bob" holds the permission "gateway.use"
    And "bob" holds the permission "gateway.approve_servers"
    When "bob" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Jira", "url": "{jira}", "prefix": "jira",
        "owner": { "type": "user", "id": "{bob}" }, "credentialMode": "none" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema
    And the MCP server "jira" received 0 requests

  @operation:createServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/servers" on the gateway
    Then the response status is 401
    And the response value "/errors/0/code" is "unauthenticated"
    And the response matches the documented schema
