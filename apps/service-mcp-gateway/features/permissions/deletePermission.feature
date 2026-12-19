Feature: Revoke a permission
  Revoking a grant with `If-Match` marks it `revoking`, emits
  `mcp-gateway.permission.revoked` and queues the deletion of its
  relationship in one tenant transaction; the grant is deleted once SpiceDB
  confirmed the deletion. The answer comes once SpiceDB applied it, so the
  revoked relationship no longer counts on the next check.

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
    And "alice" granted the permission "permission" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """

  @operation:deletePermission:204 @operation:getPermission:404 @operation:getToolPermissionCheck:200
  @event:mcp-gateway.permission.revoked
  Scenario: An administrator revokes a grant, and the next check denies
    Given "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    And the response value "/data/attributes/isAllowed" is "true"
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    Then the response status is 204
    And the response has no body
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"
    And the platform received the event "mcp-gateway.permission.revoked" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": {
        "permissionId": "{permission}", "serverId": "{server}", "objectType": "tool", "objectId": "{tool}",
        "access": "tools", "subjectType": "user", "subjectId": "{bob}", "shouldIncludeSubteams": false } }
      """
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "false"
    And the response value "/data/attributes/isGranted" is "false"
    When "alice" calls GET "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response status is 404

  @operation:createPermission:201
  Scenario: The same access can be granted again after a revocation
    Given "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    When "alice" granted the permission "again" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then SpiceDB has the relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"

  @operation:deletePermission:412
  Scenario: A revocation with another ETag is refused
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "\"another\""
    Then the response status is 412
    And the response matches the documented schema
    And SpiceDB has the relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"

  @operation:deletePermission:428
  Scenario: A revocation without If-Match is refused
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response status is 428
    And the response matches the documented schema

  Scenario Outline: A grant that does not exist or may not be revoked is not found
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.use_kill_switch"
    When "<caller>" calls DELETE "/v1/permissions/<id>" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.revoked" of "acme"

    @operation:deletePermission:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7004-8000-000000000000 |
      | carol  | {permission}                   |

  @operation:deletePermission:204
  Scenario: A grant to a subject that left the organization is revoked
    Given SpiceDB lost the relationship "user:{bob}#tenant@tenant:{acme}"
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    Then the response status is 204
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"

  @operation:deletePermission:204 @operation:getToolPermissionCheck:200
  Scenario: A revocation takes one grant away; access through another grant stays
    Given the team "platform" of "acme"
    And "bob" is a member of the team "platform"
    And "alice" granted the permission "teamGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "team", "id": "{platform}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    Then the response status is 204
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"
    And SpiceDB has the relationship "mcp_gateway/server:{server}#tool_grantee@team:{platform}#member"

  @operation:createPermission:409 @operation:deletePermission:412 @operation:deletePermission:503
  @operation:getPermission:200 @operation:getPermission:404 @event:mcp-gateway.permission.revoked
  Scenario: A revocation held up behind a refused change answers 503 and completes later
    Given "agent" is a service account of "acme"
    And SpiceDB lost the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}"
    And "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    And the response status is 503
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    Then the response status is 503
    And the response value "/errors/0/code" is "relationships_not_applied"
    And the response matches the documented schema
    When "alice" calls GET "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "revoking"
    And I remember the response header "ETag" as "revokingEtag"
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    Then the response status is 412
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "permission_exists"
    When "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{revokingEtag}"
    Then the response status is 503
    And the outbox holds 1 event "mcp-gateway.permission.revoked" of "acme"
    Given the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}" exists
    Then the outbox of "acme" delivered everything
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"
    When "alice" calls GET "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response status is 404

  @operation:deleteServer:204 @operation:getPermission:404
  Scenario: A revoking grant goes with its server
    Given "agent" is a service account of "acme"
    And SpiceDB lost the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}"
    And "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    And "alice" calls DELETE "/v1/permissions/{permission}" on "mcp-gateway" with the header "If-Match" "{permissionEtag}"
    And the response status is 503
    And "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    And I remember the response header "ETag" as "currentServerEtag"
    When "alice" calls DELETE "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{currentServerEtag}"
    Then the response status is 204
    When "alice" calls GET "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response status is 404
    Given the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}" exists
    Then the outbox of "acme" delivered everything
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#grantee@user:{bob}"

  @operation:deletePermission:401
  Scenario: Without a product JWT the gateway answers 401
    When I call DELETE "/v1/permissions/{permission}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
