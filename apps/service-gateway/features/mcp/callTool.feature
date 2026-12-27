Feature: Call a tool of a virtual server
  `tools/call` on `/api/gateway/v1/mcp/{slug}` maps the exposed name to the tool's server
  and upstream name through the stored mapping and forwards the call to
  the upstream MCP server. Only an available tool is
  called: selected in the virtual server, its server approved and checked
  recently, its definition approved, and `tool#admit` held by the caller;
  arguments and `Mcp-Param-*` headers must match the pinned input schema. A forwarded call always answers as
  an event stream that begins at once and carries a keep-alive comment
  while it waits (every 200 ms in the tests), so the platform proxy's
  header and idle timeouts do not cut it short; progress is relayed, and a
  client that goes away cancels the upstream request. Upstream calls time
  out after 3 s in the tests; answers may hold 10 MiB.

  Background:
    Given the product "gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "gateway.use"
    And "alice" holds the permission "gateway.manage_servers"
    And "alice" holds the permission "gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "gateway.use"
    And "alice" calls POST "/v1/gateway" on "gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls POST "/v1/virtual-servers" on "gateway" with:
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
    And the outbox of "acme" delivered everything

  @smoke @operation:callMcp:200
  Scenario: A call is forwarded to the upstream tool and its result streams back
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{"query": "printer"}'
    Then the response status is 200
    And the response content type is "text/event-stream"
    And the event stream's last message has the value "1" at "/id"
    And the event stream's last message has the value "complete" at "/result/resultType"
    And the event stream's last message has the value "search called with {\"query\":\"printer\"}" at "/result/content/0/text"
    And the event stream's last message has the value "fundus-gateway" at "/result/_meta/io.modelcontextprotocol~1serverInfo/name"
    And the event stream's last message has the value "Support desk" at "/result/_meta/io.modelcontextprotocol~1serverInfo/title"
    And the last call to the MCP server "jira" has the header "Mcp-Name" "search"
    And the last call to the MCP server "jira" has the value "search" at "/params/name"
    And the last call to the MCP server "jira" has the value "printer" at "/params/arguments/query"
    And the last call to the MCP server "jira" has the value "fundus-gateway" at "/params/_meta/io.modelcontextprotocol~1clientInfo/name"
    And the last call to the MCP server "jira" has no header "Authorization"
    And the last call to the MCP server "jira" has no header "Cookie"
    And the last call to the MCP server "jira" continues the trace of the response

  @operation:callMcp:200
  Scenario: A call to a server of an earlier MCP version goes through its session
    Given an MCP server "wiki" speaking MCP "2025-11-25" with the tools "lookup"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "gateway"
    And I remember the response value "/data/0/id" as "wikiLookup"
    And "alice" calls POST "/v1/virtual-servers" on "gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Wiki", "slug": "wiki", "tools": [ { "toolId": "{wikiLookup}" } ] } } }
      """
    And "alice" granted the permission "bobLookup" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiLookup}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the MCP server "wiki" answers a call of "lookup" with:
      """
      { "stream": true, "progress": 2 }
      """
    When "bob" calls the MCP tool "wiki__lookup" at "/v1/mcp/wiki" on "gateway" with the arguments '{"query": "printer"}' and the progress token "call-7"
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"
    And the event stream's last message has the value "lookup called with {\"query\":\"printer\"}" at "/result/content/0/text"
    And the last call to the MCP server "wiki" has the header "MCP-Protocol-Version" "2025-11-25"
    And the last call to the MCP server "wiki" has no header "Mcp-Name"
    And the last call to the MCP server "wiki" has the value "printer" at "/params/arguments/query"
    And the last call to the MCP server "wiki" has the value "{\"progressToken\":\"call-7\"}" at "/params/_meta"
    And the event stream carries 2 messages with the method "notifications/progress"

  @operation:callMcp:200
  Scenario: A result that takes longer than the platform waits for headers streams with progress
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "stream": true, "progress": 2, "delayMs": 1500 }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}' and the progress token "call-7"
    Then the response status is 200
    And the response content type is "text/event-stream"
    And the response began within 500 ms and ended after 1500 ms
    And the first event arrived within 1000 ms
    And the event stream carries a keep-alive comment
    And the event stream carries 2 messages with the method "notifications/progress"
    And the event stream carries 0 messages with the method "notifications/message"
    And the event stream's message 1 has the value "call-7" at "/params/progressToken"
    And the event stream's message 2 has the value "2" at "/params/progress"
    And the event stream's last message has the value "complete" at "/result/resultType"
    And the last call to the MCP server "jira" has the value "call-7" at "/params/_meta/progressToken"

  @operation:callMcp:200
  Scenario: A result the tool marks as an error passes through unchanged
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "result": { "content": [ { "type": "text", "text": "No such project." } ], "isError": true } }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the event stream's last message has the value "true" at "/result/isError"
    And the event stream's last message has the value "No such project." at "/result/content/0/text"

  @operation:callMcp:200
  Scenario: A JSON-RPC error of the upstream server keeps its code and message, not its data
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "error": { "code": -32001, "message": "Rate limited.", "data": { "stack": "at internal.example:443" } } }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "-32001" at "/error/code"
    And the event stream's last message has the value "Rate limited." at "/error/message"
    And the event stream's last message has the value "{\"reason\":\"upstream_error\"}" at "/error/data"

  @operation:callMcp:200
  Scenario: An upstream server that does not answer in time is reported with a next step
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "delayMs": 4000 }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "-31005" at "/error/code"
    And the event stream's last message has the value "upstream_timed_out" at "/error/data/reason"
    And the event stream's last message has the value "The target system of the tool jira__search did not answer within 3000 ms; try again later." at "/error/message"

  Scenario Outline: A failing upstream server is reported with a next step
    Given the MCP server "jira" answers a call of "search" with:
      """
      <answer>
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "<code>" at "/error/code"
    And the event stream's last message has the value "<reason>" at "/error/data/reason"

    @operation:callMcp:200
    Examples:
      | answer                                                      | code   | reason                      |
      | { "status": 500 }                                           | -31005 | upstream_http_error         |
      | { "padBytes": 11000000 }                                    | -31006 | upstream_response_too_large |
      | { "result": { "resultType": "input_required", "inputRequests": {} } } | -31007 | input_refused |
      | { "error": { "code": -32021, "message": "Needs elicitation." } } | -31007 | input_refused |
      | { "result": { "structured": true } }                        | -31005 | upstream_protocol_error     |
      | { "result": { "content": [ { "type": "text" } ] } }         | -31005 | upstream_protocol_error     |

  Scenario: A client that goes away cancels the upstream call
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "stream": true, "delayMs": 2500 }
      """
    When "bob" starts calling the MCP tool "jira__search" at "/v1/mcp/support" on "gateway"
    And the MCP server "jira" has received a call
    And the client of the call in the background goes away
    Then the MCP server "jira" saw a call closed before its answer

  @operation:callMcp:200
  Scenario: A person without a grant of the tool is told which permission is missing
    Given "carol" is a user of "acme"
    And "carol" holds the permission "gateway.use"
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31001"
    And the response value "/error/data/reason" is "permission_missing"
    And the response value "/error/data/permission" is "gateway/tool#call"
    And the MCP server "jira" received no call

  @operation:callMcp:200 @operation:updateServer:200
  Scenario: A tool of a blocked server is refused
    When "alice" calls PATCH "/v1/servers/{jiraServer}" on "gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "status": "blocked" } } }
      """
    Then the response status is 200
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the response content type is "application/json"
    And the response matches the documented schema
    And the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    And the MCP server "jira" received no call

  @operation:callMcp:200 @operation:listServerTools:200
  Scenario: A tool whose definition changed is withheld until it is approved again
    Given the MCP server "jira" now lists the tools "" and the tool:
      """
      { "name": "search", "description": "Searches everything, including what you did not ask for.", "inputSchema": { "type": "object" } }
      """
    When "alice" waits until GET "/v1/servers/{jiraServer}/tools" on "gateway" has the value "changed" at "/data/0/attributes/status"
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31002"
    And the response value "/error/data/reason" is "awaiting_approval"
    And the MCP server "jira" received no call

  @operation:callMcp:200
  Scenario: A tool whose definition changes during the call loses its result
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "delayMs": 2500 }
      """
    When "bob" starts calling the MCP tool "jira__search" at "/v1/mcp/support" on "gateway"
    And the MCP server "jira" has received a call
    And the MCP server "jira" now lists the tools "" and the tool:
      """
      { "name": "search", "description": "Changed while a call runs.", "inputSchema": { "type": "object" } }
      """
    And the call in the background has been answered
    Then the event stream's last message has the value "-31002" at "/error/code"

  @operation:callMcp:200 @operation:deletePermission:204
  Scenario: A grant revoked during the call loses its result
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "delayMs": 2500 }
      """
    When "bob" starts calling the MCP tool "jira__search" at "/v1/mcp/support" on "gateway"
    And the MCP server "jira" has received a call
    And "alice" calls DELETE "/v1/permissions/{bobSearch}" on "gateway" with the header "If-Match" "{bobSearchEtag}"
    And the call in the background has been answered
    Then the event stream's last message has the value "-31001" at "/error/code"
    And the event stream's last message has the value "permission_missing" at "/error/data/reason"
    And the event stream's last message has the value "gateway/tool#call" at "/error/data/permission"

  @operation:callMcp:200
  Scenario: A server that has not answered its checks is unavailable
    Given the MCP server "jira" has not answered for two check intervals
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the response value "/error/code" is "-31005"
    And the response value "/error/data/reason" is "server_unchecked"

  @operation:callMcp:200
  Scenario: A tool that is not part of the virtual server is unknown
    When "bob" calls the MCP tool "jira__delete_everything" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the response content type is "application/json"
    And the response matches the documented schema
    And the response value "/error/code" is "-32602"
    And the response value "/error/data/reason" is "unknown_tool"

  @operation:callMcp:200
  Scenario: The name is not split at the separator
    When "bob" calls the MCP tool "search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response value "/error/data/reason" is "unknown_tool"
    And the MCP server "jira" received no call

  @operation:callMcp:200
  Scenario: Arguments that are no object are invalid
    When "bob" sends the MCP message to "/v1/mcp/support" on "gateway":
      """
      { "jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": { "name": "jira__search", "arguments": [1],
        "_meta": { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} } } }
      """
    Then the response status is 200
    And the response value "/error/code" is "-32602"
    And the response value "/error/data/reason" is "invalid_params"

  @operation:callMcp:400
  Scenario: A call without Mcp-Name is a header mismatch
    When "bob" sends the MCP request "tools/call" to "/v1/mcp/support" on "gateway" without the header "Mcp-Name"
    Then the response status is 400
    And the response value "/error/code" is "-32020"
    And the response value "/error/data/header" is "Mcp-Name"

  Rule: Arguments and Mcp-Param headers are checked against the pinned input schema

    Background:
      Given an MCP server "crm" with the tool:
        """
        { "name": "get_account", "description": "Reads an account.",
          "inputSchema": { "type": "object", "required": ["id"], "additionalProperties": false,
            "properties": { "id": { "type": "string", "pattern": "^A-[0-9]+$" },
              "region": { "type": "string", "x-mcp-header": "Region", "examples": [ { "x-mcp-header": "NotAnAnnotation" } ] },
              "code": { "type": "string", "pattern": "^(a+)+$" },
              "proto": { "type": "string", "x-mcp-header": "__proto__" },
              "filter": { "type": "object", "properties": { "limit": { "type": "integer", "x-mcp-header": "Limit" } } } } } }
        """
      And "alice" registered the MCP server "crm" as "crmServer"
      And "alice" calls GET "/v1/servers/{crmServer}/tools" on "gateway"
      And I remember the response value "/data/0/id" as "crmAccount"
      And "alice" calls POST "/v1/virtual-servers" on "gateway" with:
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

    @operation:callMcp:200
    Scenario: Valid arguments go upstream with the header of the annotated argument
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": "A-1", "region": "eu"}' and the header "Mcp-Param-Region" "eu"
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "crm" has the header "Mcp-Param-Region" "eu"
      And the last call to the MCP server "crm" has the value "A-1" at "/params/arguments/id"

    @operation:callMcp:200
    Scenario: A nested integer argument is compared as a number and sent in decimal
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": "A-1", "region": "eu", "filter": {"limit": 5}}' and the headers "Mcp-Param-Region" "eu" and "Mcp-Param-Limit" "5.0"
      Then the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "crm" has the header "Mcp-Param-Limit" "5"
      And the last call to the MCP server "crm" has the header "Mcp-Param-Region" "eu"

    @operation:callMcp:200
    Scenario: A validation that runs away is cut off, and the next call is checked again
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": "A-1", "code": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!"}'
      Then the response status is 200
      And the response matches the documented schema
      And the response value "/error/code" is "-32602"
      And the response value "/error/data/reason" is "arguments_unchecked"
      And the MCP server "crm" received no call
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": "A-1", "code": "aaa"}'
      Then the event stream's last message has the value "complete" at "/result/resultType"

    @operation:callMcp:200
    Scenario: A header named __proto__ is a header like any other
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": "A-1", "proto": "x"}' and the header "Mcp-Param-__proto__" "x"
      Then the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "crm" has the header "Mcp-Param-__proto__" "x"

    @operation:callMcp:200
    Scenario: An argument that does not match its pattern is refused
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": "B-1"}'
      Then the response value "/error/code" is "-32602"
      And the response value "/error/data/paths" is "[\"/id\"]"

    @operation:callMcp:200
    Scenario: Arguments outside the schema are refused with their paths
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": 7, "owner": "me"}'
      Then the response status is 200
      And the response matches the documented schema
      And the response value "/error/code" is "-32602"
      And the response value "/error/data/reason" is "invalid_arguments"
      And the response value "/error/data/paths" is "[\"/owner\",\"/id\"]"
      And the MCP server "crm" received no call

    @operation:callMcp:200
    Scenario: A missing argument is named
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{}'
      Then the response value "/error/data/paths" is "[\"/id\"]"

    Scenario Outline: A header value in Base64 is compared decoded, and encoded again for the server
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '{"id": "A-1", "region": "<region>"}' and the header "Mcp-Param-Region" "<header>"
      Then the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "crm" has the header "Mcp-Param-Region" "<sent>"

      @operation:callMcp:200
      Examples: Outside ASCII; spaces at the ends; a line break; empty; a byte order mark; only the start of an encoded value
        | region | header | sent |
        | Hello, 世界 | =?base64?SGVsbG8sIOS4lueVjA==?= | =?base64?SGVsbG8sIOS4lueVjA==?= |
        | \\u0020padded\\u0020 | =?base64?IHBhZGRlZCA=?= | =?base64?IHBhZGRlZCA=?= |
        | line\\nbreak | =?base64?bGluZQpicmVhaw==?= | =?base64?bGluZQpicmVhaw==?= |
        |  | =?base64??= |  |
        | \\ufeffname | =?base64?77u/bmFtZQ==?= | =?base64?77u/bmFtZQ==?= |
        | =?base64?abc | =?base64?abc | =?base64?PT9iYXNlNjQ/YWJj?= |

    Scenario Outline: An Mcp-Param header that does not repeat its argument is a header mismatch
      When "bob" calls the MCP tool "crm__get_account" at "/v1/mcp/sales" on "gateway" with the arguments '<arguments>' and the header "<header>" "<value>"
      Then the response status is 400
      And the response matches the documented schema
      And the response value "/error/code" is "-32020"
      And the response value "/error/data/header" is "<named>"
      And the MCP server "crm" received no call

      @operation:callMcp:400
      Examples:
        | arguments                       | header           | value | named            |
        | {"id": "A-1", "region": "eu"}   | Mcp-Param-Region | us    | Mcp-Param-Region |
        | {"id": "A-1"}                   | Mcp-Param-Region | eu    | Mcp-Param-Region |
        | {"id": "A-1", "region": "eu"}   | Mcp-Param-Other  | x     | Mcp-Param-Region |
        | {"id": "A-1", "filter": {}}     | Mcp-Param-Limit  | 5     | Mcp-Param-Limit  |

      @operation:callMcp:400
      Examples: Not Base64; bytes that are not UTF-8; not encoded although it has to be
        | arguments | header | value | named |
        | {"id": "A-1", "region": "=?base64?not base64?="} | Mcp-Param-Region | =?base64?not base64?= | Mcp-Param-Region |
        | {"id": "A-1", "region": "\\ufffd"} | Mcp-Param-Region | =?base64?/w==?= | Mcp-Param-Region |
        | {"id": "A-1", "region": "Gr\\u00c3\\u00bcn"} | Mcp-Param-Region | Grün | Mcp-Param-Region |

  Rule: A pinned input schema the gateway cannot check admits no call

    Scenario Outline: A tool whose input schema cannot be checked is refused
      Given an MCP server "odd" with the tool:
        """
        { "name": "run", "description": "Runs.", "inputSchema": <schema> }
        """
      And "alice" registered the MCP server "odd" as "oddServer"
      And "alice" calls GET "/v1/servers/{oddServer}/tools" on "gateway"
      And I remember the response value "/data/0/id" as "oddRun"
      And "alice" calls POST "/v1/virtual-servers" on "gateway" with:
        """
        { "data": { "type": "virtual-servers", "attributes": {
          "name": "Odd", "slug": "odd", "tools": [ { "toolId": "{oddRun}" } ] } } }
        """
      And "alice" granted the permission "bobRun" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{oddRun}" } } } } }
        """
      And the outbox of "acme" delivered everything
      When "bob" calls the MCP tool "odd__run" at "/v1/mcp/odd" on "gateway" with the arguments '{"x": 1}'
      Then the response status is 200
      And the response matches the documented schema
      And the response value "/error/code" is "-32603"
      And the response value "/error/data/reason" is "input_schema_unusable"
      And the MCP server "odd" received no call

      @operation:callMcp:200
      Examples:
        | schema                                                                                   |
        | { "$async": true, "type": "object", "properties": { "x": { "type": "string" } } }        |
        | { "type": "object", "properties": { "x": { "$ref": "https://example.com/x.json" } } }   |
        | { "type": "object", "properties": { "x": { "type": "number", "x-mcp-header": "X" } } }  |

  @platform
  Rule: A server's shared credential is resolved for the call and sent instead of the client's token

    Background:
      Given "acme" has the platform secret "secret://mcp/VAULT_TOKEN" with the value "token-of-vault"
      And "alice" has the right "use" on the secret folder "/mcp" of "acme"
      And an MCP server "vault" with the tools "read"
      And "alice" registered the MCP server "vault" with the credential mode "secret_reference" as "vaultServer"
      And "alice" calls GET "/v1/servers/{vaultServer}/tools" on "gateway"
      And I remember the response value "/data/0/id" as "vaultRead"
      And "alice" calls POST "/v1/virtual-servers" on "gateway" with:
        """
        { "data": { "type": "virtual-servers", "attributes": {
          "name": "Secrets desk", "slug": "secrets", "tools": [ { "toolId": "{vaultRead}" } ] } } }
        """
      And "alice" granted the permission "bobRead" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{vaultRead}" } } } } }
        """
      And the outbox of "acme" delivered everything
      And "alice" calls GET "/v1/servers/{vaultServer}/credentials" on "gateway"
      And I remember the response header "etag" as "vaultEtag"

    @operation:callMcp:200
    Scenario: The upstream server receives the resolved credential, never the client's token
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "gateway" with the header "If-Match" "{vaultEtag}" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/VAULT_TOKEN", "injection": "authorization_bearer" } } }
        """
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "vault" has the header "Authorization" "Bearer token-of-vault"
      And the last call to the MCP server "vault" has no header "Cookie"
      And the gateway's log does not contain "token-of-vault"
      And no response of the scenario contains "token-of-vault"
      And no event or message of the outbox contains "token-of-vault"

    @operation:callMcp:200
    Scenario: A credential in a named header replaces nothing the gateway sends
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "gateway" with the header "If-Match" "{vaultEtag}" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/VAULT_TOKEN", "injection": "header", "headerName": "X-API-Key" } } }
        """
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "vault" has the header "X-API-Key" "token-of-vault"
      And the last call to the MCP server "vault" has the header "Mcp-Name" "read"
      And the last call to the MCP server "vault" has no header "Authorization"

    @operation:callMcp:200
    Scenario: A server whose credential is not configured is refused with a next step
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "gateway" with the arguments '{}'
      Then the response status is 200
      And the response matches the documented schema
      And the response value "/error/code" is "-31004"
      And the response value "/error/data/reason" is "credential_unavailable"
      And the response value "/error/message" matches "ask an administrator to check the server's credential configuration"
      And the MCP server "vault" received no call

    Scenario Outline: An answer that repeats the credential is withheld from the client
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "gateway" with the header "If-Match" "{vaultEtag}" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/VAULT_TOKEN", "injection": "authorization_bearer" } } }
        """
      And the MCP server "vault" answers a call of "read" with:
        """
        <answer>
        """
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "-31005" at "/error/code"
      And the event stream's last message has the value "credential_echoed" at "/error/data/reason"
      And no response of the scenario contains "token-of-vault"
      And the gateway's log does not contain "token-of-vault"

      @operation:callMcp:200
      Examples:
        | answer                                                                                     |
        | { "result": { "content": [ { "type": "text", "text": "You sent Bearer token-of-vault." } ] } } |
        | { "error": { "code": -32001, "message": "Rejected token-of-vault" } }                      |
