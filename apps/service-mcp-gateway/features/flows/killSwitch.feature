Feature: The kill switch stops a server, a tool or a person on the next request
  "Any server, tool or person can be stopped immediately." A kill switch
  is an exclusion in SpiceDB (`blocked`), written before the trigger
  answers, and nothing is cached, so the next request is refused on every
  instance of the gateway. The SpiceDB check alone decides: a kill switch
  the trigger could not apply (`503`) stops nothing until the outbox has
  applied it; PostgreSQL only tells a refusal as a stop. A refused call names the kill
  switch (`-31003`, reason `stopped`), not a missing permission, and says
  nothing of its scope or reason.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "kim" is a user of "acme"
    And "kim" holds the permission "mcp-gateway.use"
    And "kim" holds the permission "mcp-gateway.use_kill_switch"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And "alice" granted the permission "teamJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And "alice" granted the permission "carolJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{carol}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And a second gateway

  @smoke @operation:callMcp:200 @operation:listCatalogVirtualServers:200 @operation:releaseKillSwitch:200
  Scenario: A stopped tool is refused on every instance and listed nowhere; releasing it restores it
    Given "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And the event stream's last message has the value "complete" at "/result/resultType"
    And "kim" triggered the kill switch "searchSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Returns other customers' issues." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    And the response value "/error/message" is "An administrator has stopped this tool."
    And the response does not contain "other customers"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    When "bob" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the MCP result lists the tools "jira__create_issue"
    When "bob" sends the MCP request "tools/list" to "/v1/mcp/support" on the second gateway
    Then the MCP result lists the tools "jira__create_issue"
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response does not contain "jira__search"
    When "kim" calls POST "/v1/kill-switches/{searchSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "The vendor fixed the filter." } }
      """
    Then the response status is 200
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When "bob" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the MCP result lists the tools "jira__create_issue, jira__search"

  @operation:callMcp:200 @operation:createKillSwitch:201
  Scenario: A tool stopped while a call runs loses its result
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "delayMs": 2500 }
      """
    When "bob" starts calling the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway"
    And the MCP server "jira" has received a call
    And "kim" triggered the kill switch "searchSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Returns other customers' issues." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the call in the background has been answered
    Then the event stream's last message has the value "-31003" at "/error/code"
    And the event stream's last message has the value "stopped" at "/error/data/reason"

  @operation:callMcp:200 @operation:createKillSwitch:201
  Scenario: A person stopped while a call runs loses its result
    Given the MCP server "jira" answers a call of "search" with:
      """
      { "delayMs": 2500 }
      """
    When "bob" starts calling the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway"
    And the MCP server "jira" has received a call
    And "kim" triggered the kill switch "bobSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Runaway requests.",
        "person": { "type": "user", "id": "{bob}" } } } }
      """
    And the call in the background has been answered
    Then the event stream's last message has the value "-31003" at "/error/code"
    And the event stream's last message has the value "stopped" at "/error/data/reason"

  @operation:callMcp:200 @operation:releaseKillSwitch:200
  Scenario: A stopped server is refused for every tool on every instance
    Given "kim" triggered the kill switch "jiraSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "server", "reason": "Breach at the vendor." },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    When "bob" calls the MCP tool "jira__create_issue" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the MCP server "jira" received no call
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    When "bob" sends the MCP request "tools/list" to "/v1/mcp/support" on the second gateway
    Then the response value "/result/tools" is "[]"
    When "kim" calls POST "/v1/kill-switches/{jiraSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Vendor confirmed the fix." } }
      """
    And "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

  Scenario Outline: A stopped person can make no request on any instance; others keep their access
    Given "agent" is a service account of "acme"
    And "agent" holds the permission "mcp-gateway.use"
    And "alice" granted the permission "agentJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "kim" triggered the kill switch "personSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Runaway requests.",
        "person": { "type": "<type>", "id": "{<person>}" } } } }
      """
    When "<person>" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    When "<person>" sends the MCP request "tools/list" to "/v1/mcp/support" on the second gateway
    Then the response value "/error/code" is "-31003"
    When "<person>" sends the MCP request "server/discover" to "/v1/mcp/support" on the second gateway
    Then the response value "/error/code" is "-31003"
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When "kim" calls POST "/v1/kill-switches/{personSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Reconfigured." } }
      """
    And "<person>" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

    @operation:callMcp:200 @operation:releaseKillSwitch:200
    Examples:
      | type            | person |
      | user            | bob    |
      | service_account | agent  |

  @operation:callMcp:200
  Scenario: Observe mode does not let a stopped tool through
    Given "alice" switched observe mode of "{jiraServer}" "on"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "kim" triggered the kill switch "searchSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Why." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    When "dave" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    When "dave" calls the MCP tool "jira__create_issue" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

  @operation:callMcp:200
  Scenario: A tool stopped in PostgreSQL only is still refused, as stopped, when its server was not checked in time
    Given "agent" is a service account of "acme"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And the outbox of "acme" delivered everything
    And SpiceDB lost the relationship "mcp_gateway/tool:{wikiRead}#tenant@tenant:{acme}"
    And "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiRead}" } } } } }
      """
    And the response status is 503
    And "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Why." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the response status is 503
    And the MCP server "jira" has not answered for two check intervals
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    And the MCP server "jira" received no call

  @operation:callMcp:200 @event:mcp-gateway.tool.definition_changed
  Scenario: A tool stopped in PostgreSQL only is still refused, as stopped, when its changed definition awaits approval
    Given "agent" is a service account of "acme"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And the outbox of "acme" delivered everything
    And SpiceDB lost the relationship "mcp_gateway/tool:{wikiRead}#tenant@tenant:{acme}"
    And "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiRead}" } } } } }
      """
    And the response status is 503
    And "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Why." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the response status is 503
    And the MCP server "jira" now lists the tools "create_issue" and the tool:
      """
      { "name": "search", "description": "Changed while it is stopped.", "inputSchema": { "type": "object" } }
      """
    And the platform received the event "mcp-gateway.tool.definition_changed"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    And the MCP server "jira" received no call

  @operation:callMcp:200 @operation:createKillSwitch:503
  Scenario: Kill switches held up in the outbox stop the tool and the person once SpiceDB applied them
    Given "agent" is a service account of "acme"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And the outbox of "acme" delivered everything
    And SpiceDB lost the relationship "mcp_gateway/tool:{wikiRead}#tenant@tenant:{acme}"
    And "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiRead}" } } } } }
      """
    And the response status is 503
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Why." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    Then the response status is 503
    And SpiceDB has no relationship "mcp_gateway/tool:{jiraSearch}#blocked@mcp_gateway/gateway:{acme}"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Why.",
        "person": { "type": "user", "id": "{carol}" } } } }
      """
    Then the response status is 503
    And SpiceDB has no relationship "mcp_gateway/gateway:{acme}#blocked@user:{carol}"
    When "carol" calls the MCP tool "jira__create_issue" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    Given the relationship "mcp_gateway/tool:{wikiRead}#tenant@tenant:{acme}" exists
    Then the outbox of "acme" delivered everything
    And SpiceDB has the relationship "mcp_gateway/tool:{jiraSearch}#blocked@mcp_gateway/gateway:{acme}"
    And SpiceDB has the relationship "mcp_gateway/gateway:{acme}#blocked@user:{carol}"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    When "carol" calls the MCP tool "jira__create_issue" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    When "carol" sends the MCP request "server/discover" to "/v1/mcp/support" on the second gateway
    Then the response value "/error/code" is "-31003"
    When "bob" calls the MCP tool "jira__create_issue" at "/v1/mcp/support" on the second gateway with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
