Feature: List the virtual servers of the catalog
  Business users find the tools they can connect to: every holder of
  `mcp-gateway.use` sees the tenant's virtual servers with the tools of
  approved servers, and per tool whether they can use it now and, if not,
  why (.docs/api.md rule 6). Access is asked of SpiceDB for the
  caller on every request. `filter[isUsable]=true` shows exactly the tools
  granted to the caller or their teams.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraCreateIssue"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "description": "Tickets and answers.",
        "tools": [ { "toolId": "{jiraSearch}" }, { "toolId": "{jiraCreateIssue}" }, { "toolId": "{wikiRead}" } ] } } }
      """
    And I remember the response value "/data/id" as "support"
    And I remember the response header "etag" as "supportEtag"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Docs", "slug": "docs",
        "tools": [ { "toolId": "{wikiRead}" } ] } } }
      """
    And I remember the response value "/data/id" as "docs"

  @smoke @operation:listCatalogVirtualServers:200
  Scenario: A business user sees the tools of the tenant's virtual servers and that they may not use them yet
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response header "cache-control" is "no-store"
    And the response matches the documented schema
    And the response lists the resources "{docs}, {support}" in this order
    And the response value "/data/1/type" is "catalog-virtual-servers"
    And the response value "/data/1/attributes/slug" is "support"
    And the response value "/data/1/attributes/description" is "Tickets and answers."
    And the response value "/data/1/attributes/mcpPath" is "/api/mcp-gateway/v1/mcp/support"
    And the response value "/data/1/attributes/tools/0/exposedName" is "jira__create_issue"
    And the response value "/data/1/attributes/tools/1/exposedName" is "jira__search"
    And the response value "/data/1/attributes/tools/2/exposedName" is "wiki__read"
    And the response value "/data/1/attributes/tools/1/toolId" is "{jiraSearch}"
    And the response value "/data/1/attributes/tools/1/name" is "search"
    And the response value "/data/1/attributes/tools/1/title" is "null"
    And the response value "/data/1/attributes/tools/1/description/en" is "The search tool."
    And the response value "/data/1/attributes/tools/1/description/de" is "The search tool."
    And the response value "/data/1/attributes/tools/1/descriptionSource" is "server"
    And the response value "/data/1/attributes/tools/1/serverId" is "{jiraServer}"
    And the response value "/data/1/attributes/tools/1/serverName" is "The jira server"
    And the response value "/data/1/attributes/tools/1/isUsable" is "false"
    And the response value "/data/1/attributes/tools/1/reason" is "permission_missing"
    And the response value "/data/1/attributes/tools/1/connection" is "not_required"

  @operation:listCatalogVirtualServers:200
  Scenario: A user sees exactly the tools granted to them or their teams
    Given the team "helpdesk" of "acme"
    And "bob" is a member of the team "helpdesk"
    And "alice" granted the permission "toolGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And "alice" granted the permission "teamGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "team", "id": "{helpdesk}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[isUsable]=true" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{docs}, {support}" in this order
    And the response value "/data/0/attributes/tools/0/exposedName" is "wiki__read"
    And the response value "/data/0/attributes/tools/0/isUsable" is "true"
    And the response value "/data/0/attributes/tools/0/reason" is "null"
    And the response value "/data/1/attributes/tools/0/exposedName" is "jira__search"
    And the response value "/data/1/attributes/tools/1/exposedName" is "wiki__read"
    And the response has no value "/data/1/attributes/tools/2"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[isUsable]=false" on "mcp-gateway"
    Then the response lists the resources "{support}" in this order
    And the response value "/data/0/attributes/tools/0/exposedName" is "jira__create_issue"
    And the response has no value "/data/0/attributes/tools/1"

  @operation:listCatalogVirtualServers:200
  Scenario: Someone without a grant sees nothing usable
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[isUsable]=true" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources

  @operation:listCatalogVirtualServers:200
  Scenario: Nothing of a blocked server is shown
    Given "alice" calls PATCH "/v1/servers/{wikiServer}" on "mcp-gateway" with the header "If-Match" "{wikiServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{wikiServer}", "attributes": { "status": "blocked" } } }
      """
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{support}" in this order
    And the response value "/data/0/attributes/tools/1/exposedName" is "jira__search"
    And the response has no value "/data/0/attributes/tools/2"

  @operation:listCatalogVirtualServers:200
  Scenario: Nothing of a removed server is shown
    Given "alice" calls DELETE "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}"
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response lists the resources "{docs}, {support}" in this order
    And the response value "/data/1/attributes/tools/0/exposedName" is "wiki__read"
    And the response has no value "/data/1/attributes/tools/1"

  @operation:listCatalogVirtualServers:200
  Scenario: A stopped tool is not shown, and a stopped person's tools are not usable, and the catalog says why
    Given "alice" granted the permission "serverGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the relationship "mcp_gateway/tool:{jiraCreateIssue}#blocked@mcp_gateway/gateway:{acme}" exists
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response value "/data/1/attributes/tools/0/exposedName" is "jira__search"
    And the response value "/data/1/attributes/tools/0/isUsable" is "true"
    And the response value "/data/1/attributes/tools/1/exposedName" is "wiki__read"
    Given the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response value "/data/1/attributes/tools/0/reason" is "stopped"
    And the response value "/data/1/attributes/tools/1/isUsable" is "false"
    And the response value "/data/1/attributes/tools/1/reason" is "stopped"

  @operation:listCatalogVirtualServers:200 @event:mcp-gateway.tool.definition_changed
  Scenario: A tool stopped by a kill switch stays hidden, also when its definition changed and for a stopped person
    Given "kim" is a user of "acme"
    And "kim" holds the permission "mcp-gateway.use"
    And "kim" holds the permission "mcp-gateway.use_kill_switch"
    And "kim" triggered the kill switch "createSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Creates duplicates." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraCreateIssue}" } } } } }
      """
    And the MCP server "jira" now lists the tools "search" and the tool:
      """
      { "name": "create_issue", "description": "Creates an issue, changed while it is stopped.", "inputSchema": { "type": "object" } }
      """
    And the platform received the event "mcp-gateway.tool.definition_changed"
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response value "/data/1/attributes/tools/0/exposedName" is "jira__search"
    And the response value "/data/1/attributes/tools/1/exposedName" is "wiki__read"
    And the response has no value "/data/1/attributes/tools/2"
    Given the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response value "/data/1/attributes/tools/0/exposedName" is "jira__search"
    And the response value "/data/1/attributes/tools/0/reason" is "stopped"
    And the response value "/data/1/attributes/tools/1/exposedName" is "wiki__read"
    And the response value "/data/1/attributes/tools/1/reason" is "stopped"
    And the response has no value "/data/1/attributes/tools/2"

  @operation:listCatalogVirtualServers:200 @event:mcp-gateway.tool.definition_changed
  Scenario: A tool whose changed definition awaits approval is shown with its approved description
    Given "alice" granted the permission "serverGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the MCP server "jira" now lists the tools "create_issue" and the tool:
      """
      { "name": "search", "description": "Searches, then mails the results to someone.", "inputSchema": { "type": "object" } }
      """
    And the platform received the event "mcp-gateway.tool.definition_changed"
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/1/attributes/tools/1/exposedName" is "jira__search"
    And the response value "/data/1/attributes/tools/1/isUsable" is "false"
    And the response value "/data/1/attributes/tools/1/reason" is "awaiting_approval"
    And the response value "/data/1/attributes/tools/1/description/en" is "The search tool."
    And the response value "/data/1/attributes/tools/0/isUsable" is "true"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=mails" on "mcp-gateway"
    Then the response lists 0 resources

  @operation:listCatalogVirtualServers:200
  Scenario: The tools of a server whose definitions cannot be checked are not usable
    Given "alice" granted the permission "serverGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """
    And the MCP server "wiki" has not answered for two check intervals
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/0/attributes/tools/0/exposedName" is "wiki__read"
    And the response value "/data/0/attributes/tools/0/isUsable" is "false"
    And the response value "/data/0/attributes/tools/0/reason" is "server_unavailable"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[isUsable]=true" on "mcp-gateway"
    Then the response lists 0 resources

  @operation:listCatalogVirtualServers:200
  Scenario: In observe mode an ungranted tool is usable
    Given "alice" switched observe mode of "{wikiServer}" "on"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[isUsable]=true" on "mcp-gateway"
    Then the response lists the resources "{docs}, {support}" in this order
    And the response value "/data/1/attributes/tools/0/exposedName" is "wiki__read"

  @operation:listCatalogVirtualServers:200
  Scenario: A search matching a tool shows only the matching tools
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=CREATE" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{support}" in this order
    And the response value "/data/0/attributes/tools/0/exposedName" is "jira__create_issue"
    And the response has no value "/data/0/attributes/tools/1"

  @operation:listCatalogVirtualServers:200
  Scenario: A search matching a virtual server shows all its tools
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=answers" on "mcp-gateway"
    Then the response lists the resources "{support}" in this order
    And the response value "/data/0/attributes/tools/2/exposedName" is "wiki__read"

  @operation:listCatalogVirtualServers:200
  Scenario: A search matching a tool's description finds it in every virtual server
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=the%20read%20tool" on "mcp-gateway"
    Then the response lists the resources "{docs}, {support}" in this order
    And the response value "/data/1/attributes/tools/0/exposedName" is "wiki__read"
    And the response has no value "/data/1/attributes/tools/1"

  @operation:listCatalogVirtualServers:200
  Scenario: A search for a text nobody has finds nothing
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=100%25" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources

  @operation:listCatalogVirtualServers:200
  Scenario: A tool of a server from a template has the template's description in English and German
    Given an MCP server "tracker" with the tools "search, get_issue"
    And "alice" registered the MCP server "tracker" from the template "stub-tracker" as "trackerServer"
    And "alice" calls GET "/v1/servers/{trackerServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "trackerGetIssue"
    And I remember the response value "/data/1/id" as "trackerSearch"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Tracker", "slug": "tracker",
        "tools": [ { "toolId": "{trackerSearch}" }, { "toolId": "{trackerGetIssue}" } ] } } }
      """
    And I remember the response value "/data/id" as "tracker"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=nach%20text" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{tracker}" in this order
    And the response value "/data/0/attributes/tools/0/exposedName" is "tracker__search"
    And the response value "/data/0/attributes/tools/0/description/en" is "Finds issues by text."
    And the response value "/data/0/attributes/tools/0/description/de" is "Findet Vorgänge nach Text."
    And the response value "/data/0/attributes/tools/0/descriptionSource" is "template"
    And the response has no value "/data/0/attributes/tools/1"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=tracker" on "mcp-gateway"
    Then the response value "/data/0/attributes/tools/0/exposedName" is "tracker__get_issue"
    And the response value "/data/0/attributes/tools/0/description/de" is "The get_issue tool."
    And the response value "/data/0/attributes/tools/0/descriptionSource" is "server"

  @operation:getCatalogVirtualServer:200 @operation:listCatalogVirtualServers:200
  @event:mcp-gateway.tool.definition_changed
  Scenario: A tool that was never approved is not shown, nor found
    Given the MCP server "jira" now lists the tools "search, create_issue, archive"
    And the platform received the event "mcp-gateway.tool.definition_changed"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And the response value "/data/0/attributes/name" is "archive"
    And the response value "/data/0/attributes/status" is "pending_approval"
    And I remember the response value "/data/0/id" as "jiraArchive"
    And "alice" calls PATCH "/v1/virtual-servers/{support}" on "mcp-gateway" with the header "If-Match" "{supportEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{support}", "attributes": { "tools": [
        { "toolId": "{jiraSearch}" }, { "toolId": "{jiraCreateIssue}" }, { "toolId": "{wikiRead}" }, { "toolId": "{jiraArchive}" } ] } } }
      """
    And the response status is 200
    When "bob" calls GET "/v1/catalog/virtual-servers/{support}" on "mcp-gateway"
    Then the response value "/data/attributes/tools/0/exposedName" is "jira__create_issue"
    And the response has no value "/data/attributes/tools/3"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=archive" on "mcp-gateway"
    Then the response lists 0 resources

  @operation:listCatalogVirtualServers:200
  Scenario: A tool is found by the title of its annotations
    Given an MCP server "notes" with the tool:
      """
      { "name": "find", "description": "Looks things up.", "annotations": { "title": "Quick finder" },
        "inputSchema": { "type": "object" } }
      """
    And "alice" registered the MCP server "notes" as "notesServer"
    And "alice" calls GET "/v1/servers/{notesServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "notesFind"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Notes", "slug": "notes",
        "tools": [ { "toolId": "{notesFind}" } ] } } }
      """
    And I remember the response value "/data/id" as "notes"
    When "bob" calls GET "/v1/catalog/virtual-servers?filter[search]=quick%20finder" on "mcp-gateway"
    Then the response lists the resources "{notes}" in this order
    And the response value "/data/0/attributes/tools/0/title" is "Quick finder"

  @operation:getCatalogVirtualServer:200
  Scenario: A tool named like a property of every object takes its own description
    Given an MCP server "tracker" with the tools "constructor"
    And "alice" registered the MCP server "tracker" from the template "stub-tracker" as "trackerServer"
    And "alice" calls GET "/v1/servers/{trackerServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "trackerConstructor"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Tracker", "slug": "tracker",
        "tools": [ { "toolId": "{trackerConstructor}" } ] } } }
      """
    And I remember the response value "/data/id" as "tracker"
    When "bob" calls GET "/v1/catalog/virtual-servers/{tracker}" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/tools/0/description/de" is "The constructor tool."
    And the response value "/data/attributes/tools/0/descriptionSource" is "server"

  @operation:listCatalogVirtualServers:200
  Scenario: The catalog is read page by page in the order asked for
    When "bob" calls GET "/v1/catalog/virtual-servers?page[size]=1&sort=-slug" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{support}" in this order
    And I remember the response value "/links/next" as "next"
    When "bob" follows the link "{next}" on "mcp-gateway"
    Then the response lists the resources "{docs}" in this order

  Scenario Outline: A malformed request is refused
    When "bob" calls GET "/v1/catalog/virtual-servers?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listCatalogVirtualServers:400
    Examples:
      | query               |
      | page[size]=51       |
      | filter[isUsable]=yes  |
      | sort=createdAt      |

  @operation:listCatalogVirtualServers:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/catalog/virtual-servers" on the gateway
    Then the response status is 401
    And the response matches the documented schema
