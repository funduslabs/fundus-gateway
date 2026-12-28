Feature: Speak with MCP servers of earlier versions
  The gateway speaks MCP 2026-07-28 with an upstream server. A server that
  answers like one of an earlier version is asked to `initialize`, and every
  later request goes through the session it opens. The gateway remembers for
  each URL which version is spoken there, and asks again when the server
  behind the URL changed. A session belongs to one tenant, server and
  credential. A server waiting for approval is not checked in the background,
  so all but the last of the scenarios on sessions see only the requests of their registrations.

  Background:
    Given the product "gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "gateway.use"
    And "alice" holds the permission "gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "gateway"

  Scenario: The gateway offers its newest earlier version and keeps the session
    Given an MCP server "wiki" speaking MCP "2025-06-18" with the tools "lookup"
    When "alice" registered the MCP server "wiki" as "first"
    And "alice" registered the MCP server "wiki" with the prefix "wiki2" as "second"
    Then the MCP server "wiki" received the requests "tools/list, initialize, notifications/initialized, tools/list, tools/list"
    And request 1 to the MCP server "wiki" has the header "MCP-Protocol-Version" "2026-07-28"
    And request 2 to the MCP server "wiki" has no header "MCP-Protocol-Version"
    And request 2 to the MCP server "wiki" has the value "2025-11-25" at "/params/protocolVersion"
    And request 2 to the MCP server "wiki" has the value "fundus-gateway" at "/params/clientInfo/name"
    And request 4 to the MCP server "wiki" has the header "MCP-Protocol-Version" "2025-06-18"
    And request 4 to the MCP server "wiki" has no header "Mcp-Method"
    And request 4 to the MCP server "wiki" has the value "{}" at "/params"

  Scenario Outline: A server that refuses MCP 2026-07-28 as an unsupported version (<status>) is asked to initialize
    Given an MCP server "wiki" speaking MCP "2025-06-18" that refuses MCP 2026-07-28 with <status> -32022, with the tools "lookup"
    When "alice" registered the MCP server "wiki" as "server"
    Then the MCP server "wiki" received the requests "tools/list, initialize, notifications/initialized, tools/list"
    When "alice" calls GET "/v1/servers/{server}/tools" on "gateway"
    Then the response lists 1 resource

    Examples:
      | status |
      | 200    |
      | 400    |

  Scenario: A server that keeps no sessions is asked without one
    Given an MCP server "wiki" speaking MCP "2025-06-18" without sessions with the tools "lookup"
    When "alice" registered the MCP server "wiki" as "server"
    Then the MCP server "wiki" received the requests "tools/list, initialize, notifications/initialized, tools/list"
    And no request of the MCP server "wiki" carried the header "Mcp-Session-Id"

  Scenario: A session the server forgot is opened again, once
    Given an MCP server "wiki" speaking MCP "2025-06-18" with the tools "lookup"
    And "alice" registered the MCP server "wiki" as "first"
    And the MCP server "wiki" forgot its sessions
    When "alice" registered the MCP server "wiki" with the prefix "wiki2" as "second"
    Then the MCP server "wiki" received the requests "tools/list, initialize, notifications/initialized, tools/list, tools/list, initialize, notifications/initialized, tools/list"

  Scenario: Concurrent requests share one session that is being opened
    Given an MCP server "wiki" speaking MCP "2025-06-18" that takes 1000 ms to initialize, with the tools "lookup"
    When "alice" starts POST "/v1/servers" on "gateway" with the header "Idempotency-Key" "first" and:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Wiki", "url": "{wiki}", "prefix": "wiki",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    And "alice" starts POST "/v1/servers" on "gateway" with the header "Idempotency-Key" "second" and:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Wiki", "url": "{wiki}", "prefix": "wiki2",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    And the requests in the background have been answered
    Then the response status is 201
    And the MCP server "wiki" received 4 "tools/list" requests
    And the MCP server "wiki" received 1 "initialize" request

  Scenario: Two tenants never share a session
    Given the product "gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    And "erin" holds the permission "gateway.use"
    And "erin" holds the permission "gateway.manage_servers"
    And "erin" calls POST "/v1/gateway" on "gateway"
    And an MCP server "wiki" speaking MCP "2025-06-18" with the tools "lookup"
    When "alice" registered the MCP server "wiki" as "ofAcme"
    And "erin" registered the MCP server "wiki" as "ofGlobex"
    Then the MCP server "wiki" received 2 "initialize" requests

  @platform
  Scenario: Two credentials never share a session
    Given "alice" holds the permission "gateway.connect_accounts"
    And "alice" holds the permission "gateway.approve_servers"
    And "acme" has the platform secret "secret://mcp/WIKI_TOKEN" with the value "token-of-wiki"
    And "alice" has the right "use" on the secret folder "/mcp" of "acme"
    And an MCP server "wiki" speaking MCP "2025-06-18" with the tools "lookup"
    And "alice" registered the MCP server "wiki" with the credential mode "secret_reference" as "server"
    And the MCP server "wiki" received 1 "initialize" request
    And "alice" calls GET "/v1/servers/{server}/credentials" on "gateway"
    And I remember the response header "etag" as "credentialsEtag"
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "reference": "secret://mcp/WIKI_TOKEN", "injection": "authorization_bearer" } } }
      """
    Then the response status is 200
    And the MCP server "wiki" receives a request with the header "Authorization" "Bearer token-of-wiki"
    And the MCP server "wiki" received 2 "initialize" requests

  Scenario: A server of an earlier version that replaced a current one is recognised
    Given an MCP server "wiki" with the tools "lookup"
    And "alice" registered the MCP server "wiki" as "first"
    And the MCP server "wiki" now speaks MCP "2025-06-18"
    When "alice" registered the MCP server "wiki" with the prefix "wiki2" as "second"
    Then the MCP server "wiki" received the requests "tools/list, tools/list, initialize, notifications/initialized, tools/list"

  Scenario: A current server that replaced one of an earlier version is recognised and remembered
    Given an MCP server "wiki" speaking MCP "2025-06-18" with the tools "lookup"
    And "alice" registered the MCP server "wiki" as "first"
    And the MCP server "wiki" now speaks MCP "2026-07-28"
    When "alice" registered the MCP server "wiki" with the prefix "wiki2" as "second"
    And "alice" registered the MCP server "wiki" with the prefix "wiki3" as "third"
    Then the MCP server "wiki" received the requests "tools/list, initialize, notifications/initialized, tools/list, tools/list, tools/list, tools/list"
    And request 6 to the MCP server "wiki" has the header "MCP-Protocol-Version" "2026-07-28"

  @operation:createServer:422
  Scenario: A server that speaks no version the gateway does is not registered
    Given an MCP server "wiki" speaking MCP "2024-11-05" with the tools "lookup"
    When "alice" calls POST "/v1/servers" on "gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Wiki", "url": "{wiki}", "prefix": "wiki",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "none" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/detail" matches "upstream_protocol_error"
