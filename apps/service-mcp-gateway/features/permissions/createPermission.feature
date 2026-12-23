Feature: Grant a permission
  A holder of `mcp_gateway/server#manage` grants a user, service account or
  team access to a server or to one tool of it. The grant,
  `mcp-gateway.permission.granted` and the relationship write are stored in
  one tenant transaction; the answer comes once SpiceDB applied the write,
  so the next check sees it.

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
    And "alice" registered the MCP server "jira" as "server"
    And "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "tool"
    And the outbox of "acme" delivered everything

  @smoke @operation:createPermission:201 @operation:getToolPermissionCheck:200 @event:mcp-gateway.permission.granted
  Scenario: An administrator grants a user a tool, and the user may call it right away
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 201
    And the response content type is "application/vnd.api+json"
    And the response has the header "ETag"
    And the response matches the documented schema
    And the response value "/data/attributes/subject/shouldIncludeSubteams" is "false"
    And the response value "/data/relationships/server/data/id" is "{server}"
    And the response value "/data/relationships/tool/data/id" is "{tool}"
    And I remember the response value "/data/id" as "permission"
    And SpiceDB has the relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"
    And the outbox holds 1 event "mcp-gateway.permission.granted" of "acme"
    And the platform received the event "mcp-gateway.permission.granted" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": {
        "permissionId": "{permission}", "serverId": "{server}", "objectType": "tool", "objectId": "{tool}",
        "access": "tools", "subjectType": "user", "subjectId": "{bob}", "shouldIncludeSubteams": false } }
      """
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"
    And the response value "/data/attributes/isGranted" is "true"

  @operation:createPermission:201 @operation:getToolPermissionCheck:200
  Scenario: A team grant with subteams reaches the members of the team and its subteams, nobody else
    Given the team "platform" of "acme"
    And the team "engineering" of "acme"
    And the team "engineering" is a subteam of "platform"
    And "bob" is a member of the team "engineering"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" is a member of the team "platform"
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "team", "id": "{platform}", "shouldIncludeSubteams": true } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/relationships/tool/data" is "null"
    And SpiceDB has the relationship "mcp_gateway/server:{server}#tool_grantee@team:{platform}#all_members"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/canCall" is "true"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={carol}" on "mcp-gateway"
    Then the response value "/data/attributes/canCall" is "true"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={alice}" on "mcp-gateway"
    Then the response value "/data/attributes/canCall" is "false"

  @operation:createPermission:201 @operation:getToolPermissionCheck:200
  Scenario: A team grant without subteams reaches the team's own members only
    Given the team "platform" of "acme"
    And the team "engineering" of "acme"
    And the team "engineering" is a subteam of "platform"
    And "bob" is a member of the team "engineering"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" is a member of the team "platform"
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "team", "id": "{platform}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    Then the response status is 201
    And SpiceDB has the relationship "mcp_gateway/server:{server}#tool_grantee@team:{platform}#member"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isGranted" is "false"
    And the response value "/data/attributes/isAllowed" is "false"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={carol}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"

  Scenario Outline: A server grant gives the access it names
    Given "agent" is a service account of "acme"
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "<access>", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    Then the response status is 201
    And SpiceDB has the relationship "mcp_gateway/server:{server}#<relation>@service_account:{agent}"

    @operation:createPermission:201
    Examples:
      | access    | relation         |
      | prompts   | prompt_grantee   |
      | resources | resource_grantee |
      | sampling  | sampling_grantee |

  Scenario Outline: A malformed grant is refused
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions", "attributes": <attributes>, "relationships": <relationships> } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

    @operation:createPermission:400
    Examples:
      | attributes                                                                                      | relationships                                                                                                        |
      | { "access": "prompts", "subject": { "type": "user", "id": "{bob}" } }                           | { "tool": { "data": { "type": "tools", "id": "{tool}" } } }                                                          |
      | { "access": "tools", "subject": { "type": "user", "id": "{bob}" } }                             | {}                                                                                                                   |
      | { "access": "tools", "subject": { "type": "user", "id": "{bob}" } }                             | { "server": { "data": { "type": "servers", "id": "{server}" } }, "tool": { "data": { "type": "tools", "id": "{tool}" } } } |
      | { "access": "tools", "subject": { "type": "user", "id": "{bob}", "shouldIncludeSubteams": true } }    | { "tool": { "data": { "type": "tools", "id": "{tool}" } } }                                                          |
      | { "access": "everything", "subject": { "type": "user", "id": "{bob}" } }                        | { "server": { "data": { "type": "servers", "id": "{server}" } } }                                                    |

  Scenario Outline: A server or tool that does not exist or is not managed by the caller is not found
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "<kind>": { "data": { "type": "<kind>s", "id": "<id>" } } } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

    @operation:createPermission:404
    Examples:
      | caller | kind   | id                             |
      | alice  | server | 0193a000-0000-7001-8000-000000000000 |
      | alice  | tool   | 0193a000-0000-7003-8000-000000000000 |
      | carol  | server | {server}                       |
      | carol  | tool   | {tool}                         |

  @operation:createPermission:409 @event:mcp-gateway.permission.granted
  Scenario: The same grant is refused the second time
    Given "alice" granted the permission "first" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "permission_exists"
    And the response matches the documented schema
    And the outbox holds 1 event "mcp-gateway.permission.granted" of "acme"

  Scenario Outline: A subject outside the organization is refused
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "<type>", "id": "<id>" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "subject_not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

    @operation:createPermission:422
    Examples:
      | type            | id                                   |
      | user            | {erin}                               |
      | user            | 0193a000-0000-7000-8000-000000000001 |
      | service_account | 0193a000-0000-7000-8000-000000000002 |
      | team            | 0193a000-0000-7000-8000-000000000003 |
      | team            | {bob}                                |

  @operation:createPermission:503 @operation:listPermissions:200
  Scenario: A grant SpiceDB refuses is stored and answered with 503
    Given SpiceDB lost the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}"
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 503
    And the response value "/errors/0/code" is "relationships_not_applied"
    And the response matches the documented schema
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"
    When "alice" calls GET "/v1/permissions?filter[tool]={tool}" on "mcp-gateway"
    Then the response lists 1 resource

  @operation:createPermission:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/permissions" on the gateway
    Then the response status is 401
    And the response matches the documented schema
