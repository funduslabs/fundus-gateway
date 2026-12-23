Feature: The MCP endpoint of a virtual server
  MCP clients reach a virtual server at
  `https://<tenant-host>/api/mcp-gateway/v1/mcp/{slug}`: the platform
  authenticates the client's token and forwards the request with a product
  JWT, which names the principal and, in `act`, the OAuth application of the
  client. The gateway speaks MCP 2026-07-28 over Streamable HTTP: one
  JSON-RPC message per POST, protocol headers that repeat the body, and
  refusals as JSON-RPC errors. Every request needs
  `gateway#admitted`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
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
        "name": "Support desk", "slug": "support", "description": "Search the tickets of the support team.",
        "tools": [ { "toolId": "{jiraSearch}" } ] } } }
      """

  @smoke @operation:callMcp:200
  Scenario: A client discovers the virtual server through the platform
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/json"
    And the response matches the documented schema
    And the response value "/jsonrpc" is "2.0"
    And the response value "/id" is "1"
    And the response value "/result/resultType" is "complete"
    And the response value "/result/supportedVersions" is "[\"2026-07-28\"]"
    And the response value "/result/instructions" is "Search the tickets of the support team."
    # At most the interval of the definition checks, 1s in the test configuration.
    And the response value "/result/ttlMs" is "1000"
    And the response value "/result/cacheScope" is "private"
    And the response value "/result/_meta/io.modelcontextprotocol~1serverInfo/name" is "fundus-mcp-gateway"
    And the response value "/result/_meta/io.modelcontextprotocol~1serverInfo/title" is "Support desk"
    And the response has the value "/result/_meta/io.modelcontextprotocol~1serverInfo/version"

  @operation:callMcp:200
  Scenario: Discovery announces only what the endpoint serves
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/result/capabilities" is "{\"tools\":{}}"

  @operation:callMcp:200
  Scenario: A client signed in through an OAuth application reaches the endpoint
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" through the application "claude"
    Then the response status is 200
    And the response value "/result/resultType" is "complete"

  @operation:callMcp:200
  Scenario: A client that prefers event streams gets the response as one
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the header "Accept" "application/json;q=0.5, text/event-stream"
    Then the response status is 200
    And the response content type is "text/event-stream"
    And the event stream's message has the value "1" at "/id"
    And the event stream's message has the value "complete" at "/result/resultType"

  @operation:callMcp:406
  Scenario: A client that does not accept both media types is refused
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the header "Accept" "application/json"
    Then the response status is 406
    And the response content type is "application/json"
    And the response matches the documented schema
    And the response value "/error/code" is "-32600"
    And the response value "/error/data/reason" is "not_acceptable"

  @operation:callMcp:202
  Scenario: A notification is accepted without a body
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway":
      """
      { "jsonrpc": "2.0", "method": "notifications/cancelled", "params": { "requestId": 1 } }
      """
    Then the response status is 202
    And the response has no body

  @operation:callMcp:400
  Scenario: A body that is not JSON is a parse error
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway":
      """
      { "jsonrpc": "2.0",
      """
    Then the response status is 400
    And the response matches the documented schema
    And the response has no value "/id"
    And the response value "/error/code" is "-32700"
    And the response value "/error/data/reason" is "parse_error"

  Scenario Outline: A body that is not one JSON-RPC request or notification is refused
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway" with the header "Mcp-Method" "server/discover":
      """
      <body>
      """
    Then the response status is 400
    And the response matches the documented schema
    And the response value "/error/code" is "-32600"
    And the response value "/error/data/reason" is "invalid_request"

    @operation:callMcp:400
    Examples:
      | body                                                                    |
      | [ { "jsonrpc": "2.0", "id": 1, "method": "server/discover" } ]          |
      | { "jsonrpc": "2.0", "id": 1, "result": {} }                             |
      | { "jsonrpc": "2.0", "id": null, "method": "server/discover" }           |
      | { "jsonrpc": "1.0", "id": 1, "method": "server/discover" }              |
      | { "jsonrpc": "2.0", "id": 1, "method": "server/discover", "params": [] } |
      | { "jsonrpc": "2.0", "id": 1.5, "method": "server/discover" }            |

  @operation:callMcp:400
  Scenario: A request without Mcp-Method is a header mismatch
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" without the header "Mcp-Method"
    Then the response status is 400
    And the response matches the documented schema
    And the response value "/id" is "1"
    And the response value "/error/code" is "-32020"
    And the response value "/error/data/header" is "Mcp-Method"

  @operation:callMcp:400
  Scenario: Mcp-Method that names another method than the body is a header mismatch
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway" with the header "Mcp-Method" "server/discover":
      """
      { "jsonrpc": "2.0", "method": "notifications/cancelled", "params": { "requestId": 1 } }
      """
    Then the response status is 400
    And the response value "/error/code" is "-32020"
    And the response value "/error/data/reason" is "header_mismatch"

  @operation:callMcp:400
  Scenario: Mcp-Method that names a method the gateway does not serve is still a header mismatch
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the header "Mcp-Method" "tools/list"
    Then the response status is 400
    And the response value "/id" is "1"
    And the response value "/error/code" is "-32020"

  @operation:callMcp:400
  Scenario: A request without MCP-Protocol-Version is a header mismatch
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" without the header "MCP-Protocol-Version"
    Then the response status is 400
    And the response value "/id" is "1"
    And the response value "/error/code" is "-32020"
    And the response value "/error/data/header" is "MCP-Protocol-Version"

  @operation:callMcp:400
  Scenario: Another protocol version is not supported
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway" with the header "MCP-Protocol-Version" "2025-11-25":
      """
      { "jsonrpc": "2.0", "id": 1, "method": "server/discover", "params": { "_meta": {
        "io.modelcontextprotocol/protocolVersion": "2025-11-25", "io.modelcontextprotocol/clientCapabilities": {} } } }
      """
    Then the response status is 400
    And the response matches the documented schema
    And the response value "/id" is "1"
    And the response value "/error/code" is "-32022"
    And the response value "/error/data/supported" is "[\"2026-07-28\"]"
    And the response value "/error/data/requested" is "2025-11-25"

  @operation:callMcp:400
  Scenario: An unsupported version in the header that differs from _meta is a header mismatch
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the header "MCP-Protocol-Version" "2025-11-25"
    Then the response status is 400
    And the response value "/id" is "1"
    And the response value "/error/code" is "-32020"

  @operation:callMcp:400
  Scenario: A protocol version in _meta that differs from the header is a header mismatch
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway":
      """
      { "jsonrpc": "2.0", "id": "discover-1", "method": "server/discover", "params": { "_meta": {
        "io.modelcontextprotocol/protocolVersion": "2025-11-25", "io.modelcontextprotocol/clientCapabilities": {} } } }
      """
    Then the response status is 400
    And the response value "/id" is "discover-1"
    And the response value "/error/code" is "-32020"
    And the response value "/error/data/header" is "MCP-Protocol-Version"

  @operation:callMcp:400
  Scenario: A request without the _meta MCP requires is malformed
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway":
      """
      { "jsonrpc": "2.0", "id": 7, "method": "server/discover" }
      """
    Then the response status is 400
    And the response value "/id" is "7"
    And the response value "/error/code" is "-32602"

  @operation:callMcp:404
  Scenario: An unknown virtual server is not found
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/nothing-here" on "mcp-gateway"
    Then the response status is 404
    And the response matches the documented schema
    And the response value "/id" is "1"
    And the response value "/error/code" is "-32600"
    And the response value "/error/data/reason" is "not_found"

  Scenario Outline: A method the gateway does not serve is not found
    When "bob" sends the MCP request "<method>" to "/v1/mcp/support" on "mcp-gateway"
    Then the response status is 404
    And the response matches the documented schema
    And the response value "/error/code" is "-32601"
    And the response value "/error/data/reason" is "method_not_found"

    @operation:callMcp:404
    Examples:
      | method               |
      | ping                 |
      | initialize           |
      | logging/setLevel     |
      | subscriptions/listen |

  @operation:callMcp:403
  Scenario: A request from another origin than the tenant's is forbidden
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the header "Origin" "https://attacker.example"
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/error/data/reason" is "origin_forbidden"

  Scenario Outline: An Origin that is not exactly the tenant origin is forbidden
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the header "Origin" "<origin>"
    Then the response status is 403
    And the response value "/error/data/reason" is "origin_forbidden"

    @operation:callMcp:403
    Examples:
      | origin                                    |
      | {tenantOrigin}/path                       |
      | {tenantOrigin}, https://attacker.example |
      | null                                      |

  @operation:callMcp:403
  Scenario: The Origin is checked before anything else of the request
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway" with the header "Origin" "https://attacker.example":
      """
      not even JSON
      """
    Then the response status is 403

  @operation:callMcp:403
  Scenario: A foreign Origin is refused before Accept is looked at
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the headers "Origin" "https://attacker.example" and "Accept" "text/html"
    Then the response status is 403

  @operation:callMcp:404
  Scenario: A method name inherited by JavaScript objects is still an unknown method
    When "bob" sends the MCP request "toString" to "/v1/mcp/support" on "mcp-gateway"
    Then the response status is 404
    And the response value "/error/code" is "-32601"

  @operation:callMcp:200
  Scenario: A request from the tenant origin is served
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway" with the header "Origin" "{tenantOrigin}"
    Then the response status is 200

  @operation:callMcp:413
  Scenario: A body above the limit is refused
    When "bob" sends the MCP request "server/discover" padded to 1100000 bytes to "/v1/mcp/support" on "mcp-gateway"
    Then the response status is 413
    And the response matches the documented schema
    And the response value "/error/data/reason" is "request_too_large"

  @operation:callMcp:401
  Scenario: A request without a product JWT never reaches the endpoint
    When I call POST "/v1/mcp/support" on the gateway
    Then the response status is 401
    And the response content type is "application/json"
    And the response matches the documented schema
    And the response has no value "/id"
    And the response value "/error/data/reason" is "unauthenticated"

  @operation:callMcp:200
  Scenario: A person stopped by the kill switch is refused
    Given the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "bob" sends the MCP request "server/discover" to "/v1/mcp/support" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"

  @operation:callMcp:403
  Scenario: A notification of a person stopped by the kill switch is refused
    Given the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "bob" sends the MCP message to "/v1/mcp/support" on "mcp-gateway":
      """
      { "jsonrpc": "2.0", "method": "notifications/cancelled", "params": { "requestId": 1 } }
      """
    Then the response status is 403
    And the response matches the documented schema
    And the response has no value "/id"
    And the response value "/error/code" is "-31003"

  @operation:callMcp:200
  Scenario: A person without mcp-gateway.use is told which permission is missing
    Given "carol" is a user of "acme"
    When "carol" sends the MCP request "server/discover" to "/v1/mcp/support" on the gateway directly
    Then the response status is 200
    And the response value "/error/code" is "-31001"
    And the response value "/error/data/permission" is "mcp-gateway.use"
