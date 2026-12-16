Feature: Logs and metrics of the gateway
  Operators read the gateway with the tools they use for every service of
  the installation. A request is recorded in its span and in the histogram
  `http.server.request.duration`, not in the log: neither a handled request
  nor a refused one writes a log entry, and the trace ID in `traceresponse`
  is the only correlation ID, so no response carries `X-Request-Id`. What
  the gateway logs while it handles a request names the caller. Its
  metrics are served on a port of their own without any configuration,
  and no metric attribute holds an ID.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"

  @operation:getMe:200
  Scenario: A handled request writes no log entry and no request ID
    When "alice" calls GET "/v1/me" on the gateway directly
    Then the response status is 200
    And the response has no header "x-request-id"
    And the gateway logged nothing for the last request

  @operation:getMe:401
  Scenario: Refused requests write no log entry and no request ID
    When "alice" calls GET "/v1/me" on the gateway directly with her platform token
    Then the response status is 401
    And the response has no header "x-request-id"
    And the gateway logged nothing for the last request
    When I call GET "/v1/no-such-operation" on the gateway
    Then the response status is 404
    And the response has no header "x-request-id"
    And the gateway logged nothing for the last request

  @operation:callMcp:200
  Scenario: What the gateway logs while it handles a request names the caller
    Given "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" granted the permission "bobJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the MCP server "jira" answers a call of "search" with:
      """
      { "delayMs": 4000 }
      """
    And I note the end of the gateway's log
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "-31005" at "/error/code"
    And the gateway logged "tool call failed upstream" since, with:
      """
      { "sub": "{bob}", "tenantId": "{acme}", "service.name": "service-mcp-gateway" }
      """

  @operation:callMcp:200
  Scenario: A gateway without telemetry settings serves its metrics on port 9464
    Given "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" granted the permission "aliceJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And a second gateway without telemetry settings
    When "alice" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When I read the metrics at "http://127.0.0.1:9464/metrics" in the second gateway's container
    Then the metrics list "fundus_mcp_gateway_authz_duration_count"
    And the metrics list "fundus_mcp_gateway_upstream_duration_count"
    And the metrics list "http_server_request_duration_count"
    And no metric attribute holds an ID
