Feature: The gateway checks the permissions of its operations itself
  The service that serves an operation checks its permission on every
  request, whatever is in front of it (*Authorisation*, Principles (4)),
  and answers `403` when the check fails (§ 9.8 (7)). Called directly with
  a valid product JWT, without the platform proxy, a person who lacks the
  permission is refused with `403` `permission_missing` by the gateway's
  own check: lists and overviews included, which are never answered empty
  instead.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "dave" is a user of "acme"

  Scenario Outline: A person without mcp-gateway.use is refused by the gateway itself
    When "dave" calls <method> "<path>" on the gateway directly
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:deleteConnection:403 @operation:getCatalogVirtualServer:403 @operation:getClientSetup:403
    @operation:getConnection:403 @operation:getMe:403 @operation:listCatalogVirtualServers:403
    @operation:listConnections:403
    Examples:
      | method | path                                                                  |
      | GET    | /v1/me                                                                |
      | GET    | /v1/catalog/virtual-servers                                           |
      | GET    | /v1/catalog/virtual-servers/0193a000-0000-7002-8000-000000000000            |
      | GET    | /v1/catalog/virtual-servers/0193a000-0000-7002-8000-000000000000/client-setup |
      | GET    | /v1/connections                                                       |
      | GET    | /v1/connections/0193a000-0000-7006-8000-000000000000                        |
      | DELETE | /v1/connections/0193a000-0000-7006-8000-000000000000                        |

  @operation:createConnectionAuthorization:403
  Scenario: A person without mcp-gateway.use cannot start connecting an account
    When "dave" calls POST "/v1/connection-authorizations" on the gateway directly with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "0193a000-0000-7001-8000-000000000000" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @operation:completeConnectionAuthorization:403
  Scenario: A person without mcp-gateway.use cannot complete connecting an account
    When "dave" calls GET "/v1/connection-authorizations/callback/0193a000-0000-7001-8000-000000000000?state=s&code=c" on the gateway directly
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @smoke @operation:getMe:200
  Scenario: The same person is let through once they hold mcp-gateway.use
    Given "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.connect_accounts"
    When "dave" calls GET "/v1/me" on the gateway directly
    Then the response status is 200
    And the response value "/data/id" is "{dave}"

  Scenario Outline: A person with mcp-gateway.use alone is refused every administrative list
    Given "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.connect_accounts"
    When "dave" calls GET "<path>" on the gateway directly
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:exportAuditRecords:403 @operation:getPendingOverview:403 @operation:getStoppedOverview:403
    @operation:listApprovals:403 @operation:listAuditRecords:403 @operation:listKillSwitches:403
    @operation:listPermissions:403 @operation:listReidentifications:403 @operation:listServers:403
    @operation:listVirtualServers:403
    Examples:
      | path                                                                                   |
      | /v1/approvals                                                                          |
      | /v1/audit-records                                                                      |
      | /v1/audit-records/export?filter[from]=2026-01-01T00:00:00Z&format=json                 |
      | /v1/kill-switches                                                                      |
      | /v1/overview/pending                                                                   |
      | /v1/overview/stopped                                                                   |
      | /v1/permissions                                                                        |
      | /v1/reidentifications                                                                  |
      | /v1/servers                                                                            |
      | /v1/virtual-servers                                                                    |
