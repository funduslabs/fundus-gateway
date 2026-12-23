@platform
Feature: Apply the recommended permissions of a server
  The administrator confirms the recommendations of a server's template in
  one action: each accepted recommendation is granted to the users and
  teams chosen for it. A grant lets nobody call a tool before
  the server and the tool are approved.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "bob" is a user of "acme"
    And the relationship "team:0193a000-0000-7000-8000-000000000011#tenant@tenant:{acme}" exists
    And the relationship "team:0193a000-0000-7000-8000-000000000012#tenant@tenant:{acme}" exists
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "tracker" with the tools "search, get_issue, create_issue"
    And "alice" registered the MCP server "tracker" from the template "stub-tracker" as "server"
    And "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    And I remember the response value "/data/0/attributes/tools/0/id" as "search"
    And I remember the response value "/data/0/attributes/tools/1/id" as "getIssue"
    And I remember the response value "/data/1/attributes/tools/0/id" as "createIssue"
    And I remember the response header "ETag" as "recommendationsEtag"

  @smoke @operation:applyRecommendedPermissions:200 @event:mcp-gateway.permission.granted
  Scenario: An administrator applies the recommendations in one confirmed action
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "team", "id": "0193a000-0000-7000-8000-000000000011", "shouldIncludeSubteams": true } ] },
        { "recommendation": "write", "grantees": [ { "type": "user", "id": "{bob}" }, { "type": "team", "id": "0193a000-0000-7000-8000-000000000012" } ] }
      ] } } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/id" is "{server}"
    And SpiceDB has the relationship "mcp_gateway/tool:{search}#grantee@team:0193a000-0000-7000-8000-000000000011#all_members"
    And SpiceDB has the relationship "mcp_gateway/tool:{getIssue}#grantee@team:0193a000-0000-7000-8000-000000000011#all_members"
    And SpiceDB has the relationship "mcp_gateway/tool:{createIssue}#grantee@user:{bob}"
    And SpiceDB has the relationship "mcp_gateway/tool:{createIssue}#grantee@team:0193a000-0000-7000-8000-000000000012#member"
    And SpiceDB has no relationship "mcp_gateway/tool:{search}#grantee@user:{bob}"
    And the outbox holds 4 events "mcp-gateway.permission.granted" of "acme"
    And the platform received the event "mcp-gateway.permission.granted" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": {
        "serverId": "{server}", "objectType": "tool", "objectId": "{createIssue}", "access": "tools",
        "subjectType": "user", "subjectId": "{bob}", "shouldIncludeSubteams": false } }
      """

  @operation:applyRecommendedPermissions:200 @operation:deletePermission:204 @operation:getPermission:200
  @operation:listPermissions:200 @event:mcp-gateway.permission.granted
  Scenario: Applied recommendations are grants that are listed, revoked and not granted twice
    Given "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    When "alice" calls GET "/v1/permissions?filter[subject]={bob}" on "mcp-gateway"
    Then the response lists 2 resources
    And I remember the response value "/data/0/id" as "grant"
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 200
    And the outbox holds 2 events "mcp-gateway.permission.granted" of "acme"
    When "alice" calls GET "/v1/permissions/{grant}" on "mcp-gateway"
    And I remember the response header "ETag" as "grantEtag"
    And "alice" calls DELETE "/v1/permissions/{grant}" on "mcp-gateway" with the header "If-Match" "{grantEtag}"
    Then the response status is 204
    When "alice" calls GET "/v1/permissions?filter[subject]={bob}" on "mcp-gateway"
    Then the response lists 1 resource

  @operation:applyRecommendedPermissions:200 @event:mcp-gateway.permission.granted
  Scenario: Only the accepted recommendations are granted
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] }
      ] } } }
      """
    Then the response status is 200
    And SpiceDB has the relationship "mcp_gateway/tool:{search}#grantee@user:{bob}"
    And SpiceDB has no relationship "mcp_gateway/tool:{createIssue}#grantee@user:{bob}"
    And the outbox holds 2 events "mcp-gateway.permission.granted" of "acme"

  @operation:applyRecommendedPermissions:412 @operation:updateServer:200
  Scenario: Applying needs the ETag of the recommendations as they are now
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "name": "Renamed" } } }
      """
    And "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 412
    And the response value "/errors/0/code" is "precondition_failed"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

  @operation:applyRecommendedPermissions:412
  Scenario: If-Match "*" does not confirm the recommendations
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 412
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

  @operation:applyRecommendedPermissions:200 @operation:applyRecommendedPermissions:412
  @operation:applyRecommendedPermissions:428 @event:mcp-gateway.permission.granted
  Scenario: A retry with the same Idempotency-Key grants once
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the headers "If-Match" "{recommendationsEtag}" and "Idempotency-Key" "apply-read" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 200
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the headers "If-Match" "{recommendationsEtag}" and "Idempotency-Key" "apply-read" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 200
    And the outbox holds 2 events "mcp-gateway.permission.granted" of "acme"
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the headers "If-Match" "*" and "Idempotency-Key" "apply-read" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 412
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "Idempotency-Key" "apply-read" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 428

  Scenario Outline: A grantee that is not a user or team of the organisation is refused before anything is written
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" }, <grantee> ] } ] } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "grantee_unknown"
    And the response value "/errors/0/source/pointer" is "/data/attributes/grants/0/grantees/1/id"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"
    And SpiceDB has no relationship "mcp_gateway/tool:{search}#grantee@user:{bob}"

    @operation:applyRecommendedPermissions:422
    Examples:
      | grantee                                                  |
      | { "type": "user", "id": "{erin}" }                       |
      | { "type": "team", "id": "0193a000-0000-7000-8000-000000000019" } |

  @operation:applyRecommendedPermissions:428
  Scenario: Applying without If-Match is refused
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 428
    And the response matches the documented schema

  Scenario Outline: An application that does not fit the recommendations is refused
    When "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [ <grants> ] } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response value "/errors/0/source/pointer" is "<pointer>"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

    @operation:applyRecommendedPermissions:400
    Examples:
      | grants                                                                                                       | pointer                                         |
      | { "recommendation": "read" }                                                                                 | /data/attributes/grants/0/grantees              |
      | { "recommendation": "admin", "grantees": [ { "type": "user", "id": "{bob}" } ] }                             | /data/attributes/grants/0/recommendation        |
      | { "recommendation": "read", "grantees": [] }                                                                 | /data/attributes/grants/0/grantees              |
      | { "recommendation": "read", "grantees": [ { "type": "tenant", "id": "{acme}" } ] }                           | /data/attributes/grants/0/grantees/0/type       |

  @operation:applyRecommendedPermissions:409
  Scenario: A server without a template has nothing to apply
    Given an MCP server "plain" with the tools "search"
    And "alice" registered the MCP server "plain" as "plainServer"
    When "alice" calls POST "/v1/servers/{plainServer}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{plainServerEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "server_without_template"
    And the response matches the documented schema

  @operation:applyRecommendedPermissions:409
  Scenario: A server whose tools are not discovered yet has nothing to apply
    Given an MCP server "sso" that wants a token and has the tools "read"
    And "alice" registered the MCP server "sso" from the template "stub-sso" as "ssoServer"
    When "alice" calls POST "/v1/servers/{ssoServer}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{ssoServerEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "server_tools_not_discovered"

  Scenario Outline: A server that does not exist or may not be managed is not found
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls POST "/v1/servers/<id>/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{bob}" } ] } ] } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

    @operation:applyRecommendedPermissions:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7001-8000-000000000000 |
      | dave   | {server}                       |

  @operation:applyRecommendedPermissions:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/servers/{server}/apply-recommended-permissions" on the gateway
    Then the response status is 401
    And the response matches the documented schema
