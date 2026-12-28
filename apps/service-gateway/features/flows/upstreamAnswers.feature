Feature: Read the answers of upstream MCP servers
  An upstream server may answer a call as JSON or on an event stream, whose
  lines and events may arrive in any pieces. The gateway passes on only a
  complete answer to its own request, and reports everything else as a failure
  of the upstream server. In the answers below, `{answer}` stands for the
  complete JSON-RPC answer, `{answerStart}` and `{answerEnd}` for its two parts.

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

  Scenario Outline: An answer is read however its event stream is written
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "result": { "content": [ { "type": "text", "text": "found" } ] }, "frames": <frames> }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "found" at "/result/content/0/text"

    @operation:callMcp:200
    Examples: Comments, other fields and data on two lines; a CRLF split across chunks; a lone CR
      | frames                                                                                |
      | [": comment\\nevent: message\\nid: 7\\ndata: {answerStart}\\ndata: {answerEnd}\\n\\n"] |
      | ["data: {answerStart}\\r", "\\ndata: {answerEnd}\\r\\n\\r", "\\n"]                   |
      | ["data: {answer}\\r\\r"]                                                              |

  @operation:callMcp:200
  Scenario: A character split across two chunks stays whole
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "frames": [ "data: {answerStart}\ndata: \"id\":{id},\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"gr", [195], [188], "n\"}]}}\n\n" ] }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the event stream's last message has the value "grün" at "/result/content/0/text"

  @operation:callMcp:200
  Scenario: Messages that are no notification or no answer are skipped
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "result": { "content": [ { "type": "text", "text": "last" } ] }, "frames": [
        "data: {\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"notifications/progress\",\"params\":{\"progressToken\":\"call-7\",\"progress\":1}}\n\n",
        "data: {\"method\":\"notifications/progress\",\"params\":{\"progressToken\":\"call-7\",\"progress\":2}}\n\n",
        "data: {\"jsonrpc\":\"2.0\",\"method\":\"notifications/progress\",\"params\":{\"progressToken\":\"another\",\"progress\":3}}\n\n",
        "data: {\"jsonrpc\":\"2.0\",\"method\":\"x\",\"id\":{id},\"result\":{\"content\":[]}}\n\n",
        "data: {answer}\n\n" ] }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}' and the progress token "call-7"
    Then the event stream carries 0 messages with the method "notifications/progress"
    And the event stream's last message has the value "last" at "/result/content/0/text"

  @operation:callMcp:200
  Scenario: Progress is not relayed to a client that asked for none
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "stream": true, "progress": 2 }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the event stream carries 0 messages with the method "notifications/progress"
    And the event stream's last message has the value "complete" at "/result/resultType"

  Scenario Outline: An event stream without a valid answer to the call is a failure
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "frames": [ "<frame>" ] }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "-31005" at "/error/code"
    And the event stream's last message has the value "<reason>" at "/error/data/reason"

    @operation:callMcp:200
    Examples: No blank line at the end; a result and an error; the id null; another id
      | frame                                                                                                          | reason                  |
      | data: {answer}\\n                                                                                              | upstream_unreachable    |
      | data: {\"jsonrpc\":\"2.0\",\"id\":{id},\"result\":{\"content\":[]},\"error\":{\"code\":1,\"message\":\"x\"}}\\n\\n | upstream_protocol_error |
      | data: {\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"x\"}}\\n\\n                     | upstream_protocol_error |
      | data: {\"jsonrpc\":\"2.0\",\"id\":\"other\",\"result\":{\"content\":[]}}\\n\\n                                    | upstream_protocol_error |

  @operation:callMcp:200
  Scenario: An event stream that stops before its answer times out and is closed
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "stream": true, "progress": 1, "delayMs": 4000 }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the event stream's last message has the value "upstream_timed_out" at "/error/data/reason"
    And the MCP server "jira" saw a call closed before its answer

  Scenario Outline: The size limit counts the decoded bytes, on an event stream too
    Given the MCP server "jira" answers a call of "search" with:
      """
      <answer>
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the event stream's last message has the value "<value>" at "<pointer>"

    @operation:callMcp:200
    Examples:
      | answer                                 | pointer            | value                       |
      | { "padBytes": 11000000, "gzip": true } | /error/data/reason | upstream_response_too_large |
      | { "padBytes": 5000, "gzip": true }     | /result/resultType | complete                    |
      | { "padBytes": 11000000, "stream": true } | /error/data/reason | upstream_response_too_large |

  @operation:callMcp:200
  Scenario: A bad request of a current server is tried as an earlier version once and then stands
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "status": 400 }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the event stream's last message has the value "upstream_http_error" at "/error/data/reason"
    And the MCP server "jira" received 1 "tools/call" request
    And the MCP server "jira" received 1 "initialize" request

  @operation:callMcp:200
  Scenario: A server that refuses the protocol version is tried as an earlier version once and its refusal then stands
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "status": 400, "error": { "code": -32022, "message": "Unsupported protocol version" } }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "gateway" with the arguments '{}'
    Then the event stream's last message has the value "-32022" at "/error/code"
    And the event stream's last message has the value "upstream_error" at "/error/data/reason"
    And the MCP server "jira" received 1 "tools/call" request
    And the MCP server "jira" received 1 "initialize" request

  @operation:callMcp:200
  Scenario: A tool name outside ASCII reaches the server in Base64
    Given an MCP server "wiki" with the tools "suche_ä"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "gateway"
    And I remember the response value "/data/0/id" as "wikiSearch"
    And I remember the response value "/data/0/attributes/exposedName" as "exposedName"
    And "alice" calls POST "/v1/virtual-servers" on "gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Wiki", "slug": "wiki", "tools": [ { "toolId": "{wikiSearch}" } ] } } }
      """
    And "alice" granted the permission "bobWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    When "bob" calls the MCP tool "{exposedName}" at "/v1/mcp/wiki" on "gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the last call to the MCP server "wiki" has the value "suche_ä" at "/params/name"
    And the last call to the MCP server "wiki" has the header "Mcp-Name" "=?base64?c3VjaGVfw6Q=?="
