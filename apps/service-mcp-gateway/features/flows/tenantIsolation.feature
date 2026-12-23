Feature: Tenants stay apart in the gateway's data
  Every row carries its tenant, keys start with it and row-level security
  admits only the tenant of the transaction, which comes from the product
  JWT alone. One tenant's gateway, servers, tools,
  grants, kill switches, connections and audit records neither block nor reveal another's: they are not found across
  tenants, and nobody grants on another tenant's objects.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.connect_accounts"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    And "erin" holds the permission "mcp-gateway.use"
    And "erin" holds the permission "mcp-gateway.connect_accounts"
    And "erin" holds the permission "mcp-gateway.manage_servers"

  @operation:createGateway:201 @event:mcp-gateway.gateway.provisioned
  Scenario: Two tenants each provision their own gateway
    When "alice" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 201
    And the response value "/data/id" is "{acme}"
    When "erin" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 201
    And the response value "/data/id" is "{globex}"
    And SpiceDB has the relationship "mcp_gateway/gateway:{globex}#tenant@tenant:{globex}"
    And the outbox holds 1 event "mcp-gateway.gateway.provisioned" of "globex"
    And the outbox holds 1 event "mcp-gateway.gateway.provisioned" of "acme"

  @operation:completeConnectionAuthorization:404 @operation:createConnectionAuthorization:404
  @operation:deleteServer:404 @operation:getServer:404 @operation:getServerCredentials:404
  @operation:listServers:200 @operation:listServerTools:404 @operation:updateServer:404
  @operation:updateServerCredentials:404
  Scenario: One tenant's servers and tools are not found by another
    Given an MCP server "jira" with the tools "search"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "jira" as "globexServer"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "alice" calls GET "/v1/servers/{globexServer}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/servers/{globexServer}/tools" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls PATCH "/v1/servers/{globexServer}" on "mcp-gateway" with the header "If-Match" "{globexServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{globexServer}", "attributes": { "name": "Taken over" } } }
      """
    Then the resource of the other organization is not found
    When "alice" calls DELETE "/v1/servers/{globexServer}" on "mcp-gateway" with the header "If-Match" "{globexServerEtag}"
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/servers/{globexServer}/credentials" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls PATCH "/v1/servers/{globexServer}/credentials" on "mcp-gateway" with the header "If-Match" "{globexServerEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{globexServer}", "attributes": { "reference": null } } }
      """
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{globexServer}" } } }
      """
    Then the response status is 404
    When "alice" calls GET "/v1/connection-authorizations/callback/{globexServer}?code=abc&state=x" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/servers" on "mcp-gateway"
    Then the response lists nothing of the other organization
    And the outbox holds 0 events "mcp-gateway.server.updated" of "globex"
    And the outbox holds 0 events "mcp-gateway.server.removed" of "globex"
    And the outbox holds 0 events "mcp-gateway.server.credentials_changed" of "globex"

  @operation:listServerTools:200
  Scenario: Two tenants each register a server with the same prefix
    Given an MCP server "jira" with the tools "search"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "alice" registered the MCP server "jira" as "acmeServer"
    And "erin" registered the MCP server "jira" as "globexServer"
    When "alice" calls GET "/v1/servers/{acmeServer}/tools" on "mcp-gateway"
    Then the response value "/data/0/attributes/exposedName" is "jira__search"
    And I remember the response value "/data/0/id" as "acmeTool"
    When "erin" calls GET "/v1/servers/{globexServer}/tools" on "mcp-gateway"
    Then the response value "/data/0/attributes/exposedName" is "jira__search"
    And I remember the response value "/data/0/id" as "globexTool"
    And SpiceDB has the relationship "mcp_gateway/tool:{globexTool}#tenant@tenant:{globex}"
    And SpiceDB has no relationship "mcp_gateway/tool:{acmeTool}#tenant@tenant:{globex}"

  @operation:approveApproval:404 @operation:getApproval:404 @operation:listApprovals:200
  @operation:rejectApproval:404 @operation:updateServer:404
  Scenario: One tenant's approvals are not found or decided by another
    Given an MCP server "jira" with the tools "search"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "jira" as "globexServer"
    And "erin" calls GET "/v1/approvals" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "globexApproval"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "alice" calls GET "/v1/approvals/{globexApproval}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/approvals/{globexApproval}/approve" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/approvals/{globexApproval}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Not ours." } }
      """
    Then the resource of the other organization is not found
    When "alice" calls PATCH "/v1/servers/{globexServer}" on "mcp-gateway" with the header "If-Match" "{globexServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{globexServer}", "attributes": { "status": "blocked" } } }
      """
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/approvals" on "mcp-gateway"
    Then the response lists nothing of the other organization
    And the outbox holds 0 events "mcp-gateway.server.approved" of "globex"
    And the outbox holds 0 events "mcp-gateway.server.rejected" of "globex"
    And SpiceDB has no relationship "mcp_gateway/server:{globexServer}#approved@mcp_gateway/gateway:{globex}"

  @operation:applyRecommendedPermissions:404 @operation:listRecommendedPermissions:404
  Scenario: One tenant's recommended permissions are neither read nor applied by another
    Given an MCP server "tracker" with the tools "search"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "tracker" from the template "stub-tracker" as "globexServer"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "alice" calls GET "/v1/servers/{globexServer}/recommended-permissions" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/servers/{globexServer}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{globexServerEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{alice}" } ] } ] } } }
      """
    Then the resource of the other organization is not found
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "globex"
    And the outbox holds 0 events "mcp-gateway.permission.granted" of "acme"

  @operation:createPermission:404 @operation:deletePermission:404 @operation:getPermission:404
  @operation:getToolPermissionCheck:200 @operation:getToolPermissionCheck:404 @operation:listPermissions:200
  @event:mcp-gateway.permission.granted
  Scenario: One tenant's grants are not found, revoked or added to by another
    Given an MCP server "jira" with the tools "search"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "jira" as "globexServer"
    And "erin" calls GET "/v1/servers/{globexServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "globexTool"
    And "erin" granted the permission "globexGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{erin}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{globexTool}" } } } } }
      """
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "alice" registered the MCP server "jira" as "acmeServer"
    And "alice" calls GET "/v1/servers/{acmeServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "acmeTool"
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={erin}" on "mcp-gateway"
    Then the response status is 200
    And the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isGranted": false, "isAdmitted": false } } }
      """
    When "alice" calls GET "/v1/permissions/{globexGrant}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls DELETE "/v1/permissions/{globexGrant}" on "mcp-gateway" with the header "If-Match" "{globexGrantEtag}"
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/tools/{globexTool}/permission-check?subjectType=user&subjectId={erin}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{globexServer}" } } } } }
      """
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{globexTool}" } } } } }
      """
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/permissions" on "mcp-gateway"
    Then the response lists nothing of the other organization
    And SpiceDB has no relationship "mcp_gateway/server:{globexServer}#tool_grantee@user:{alice}"
    And the outbox holds 1 event "mcp-gateway.permission.granted" of "globex"
    And the outbox holds 0 events "mcp-gateway.permission.revoked" of "globex"

  @smoke @operation:getToolPermissionCheck:200
  Scenario: No grant, approval or observe mode reaches across tenants in SpiceDB
    Given "alice" holds the permission "mcp-gateway.approve_servers"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And an MCP server "jira" with the tools "search"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "alice" registered the MCP server "jira" as "acmeServer"
    And "alice" calls GET "/v1/servers/{acmeServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "acmeTool"
    And "alice" granted the permission "aliceJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{acmeServer}" } } } } }
      """
    And the relationship "mcp_gateway/tool:{acmeTool}#grantee@user:{erin}" exists
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={erin}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isAdmitted": false } } }
      """
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={alice}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"
    Given the relationship "mcp_gateway/server:{acmeServer}#approved@mcp_gateway/gateway:{globex}" exists
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={alice}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "false"
    Given SpiceDB lost the relationship "mcp_gateway/server:{acmeServer}#approved@mcp_gateway/gateway:{globex}"
    And "alice" switched observe mode of "{acmeServer}" "on"
    And the relationship "mcp_gateway/server:{acmeServer}#observed@mcp_gateway/gateway:{globex}" exists
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={dave}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "false"
    Given SpiceDB lost the relationship "mcp_gateway/server:{acmeServer}#observed@mcp_gateway/gateway:{globex}"
    When "alice" calls GET "/v1/tools/{acmeTool}/permission-check?subjectType=user&subjectId={dave}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"

  @operation:createKillSwitch:404 @operation:createKillSwitch:422 @operation:getKillSwitch:404
  @operation:listKillSwitches:200 @operation:releaseKillSwitch:404
  Scenario: One tenant's kill switches are not found, released or triggered by another
    Given an MCP server "jira" with the tools "search"
    And "erin" holds the permission "mcp-gateway.use_kill_switch"
    And "alice" holds the permission "mcp-gateway.use_kill_switch"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "jira" as "globexServer"
    And "erin" calls GET "/v1/servers/{globexServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "globexTool"
    And "erin" triggered the kill switch "globexSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Globex incident." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{globexTool}" } } } } }
      """
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "alice" calls GET "/v1/kill-switches/{globexSwitch}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/kill-switches/{globexSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Taken over." } }
      """
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "server", "reason": "Taken over." },
        "relationships": { "server": { "data": { "type": "servers", "id": "{globexServer}" } } } } }
      """
    Then the resource of the other organization is not found
    When "alice" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Taken over.",
        "person": { "type": "user", "id": "{erin}" } } } }
      """
    Then the response status is 422
    When "alice" calls GET "/v1/kill-switches" on "mcp-gateway"
    Then the response lists nothing of the other organization
    And SpiceDB has the relationship "mcp_gateway/tool:{globexTool}#blocked@mcp_gateway/gateway:{globex}"
    And SpiceDB has no relationship "mcp_gateway/gateway:{acme}#blocked@user:{erin}"
    And the outbox holds 0 events "mcp-gateway.kill_switch.released" of "globex"
    And the outbox holds 0 events "mcp-gateway.kill_switch.triggered" of "acme"

  @operation:exportAuditRecords:200 @operation:getAuditRecord:200 @operation:getAuditRecord:404
  @operation:listAuditRecords:200 @event:mcp-gateway.audit_records.exported
  Scenario: One tenant's audit records are neither found, listed nor exported by another
    Given "erin" holds the permission "mcp-gateway.read_audit"
    And "alice" holds the permission "mcp-gateway.read_audit"
    And the audit log of "globex" holds the record "globexRecord" with:
      """
      { "startedAt": "2026-11-30T08:00:00.000Z", "decision": "denied", "reason": "stopped", "outcome": "denied" }
      """
    When "erin" calls GET "/v1/audit-records/{globexRecord}" on "mcp-gateway"
    Then the response status is 200
    When "alice" calls GET "/v1/audit-records/{globexRecord}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/audit-records" on "mcp-gateway"
    Then the response lists nothing of the other organization
    When "alice" calls GET "/v1/audit-records?filter[decision]=denied&filter[from]=2026-11-30T00:00:00Z" on "mcp-gateway"
    Then the response lists nothing of the other organization
    When "alice" calls GET "/v1/audit-records/export?filter[from]=2026-11-30T00:00:00Z" on "mcp-gateway" with the header "Accept" "application/x-ndjson"
    Then the response status is 200
    And the export holds 0 lines
    And the platform received the event "mcp-gateway.audit_records.exported" with:
      """
      { "tenantId": "{acme}", "data": { "recordCount": 0 } }
      """
    And the outbox holds 0 events "mcp-gateway.audit_records.exported" of "globex"

  @operation:createVirtualServer:201 @operation:createVirtualServer:422 @operation:deleteVirtualServer:404
  @operation:getVirtualServer:404 @operation:listVirtualServers:200 @operation:updateVirtualServer:404
  @operation:updateVirtualServer:422
  Scenario: One tenant's virtual servers and tools are neither found nor selected by another
    Given an MCP server "jira" with the tools "search"
    And "erin" holds the permission "mcp-gateway.approve_servers"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "jira" as "globexServer"
    And "erin" calls GET "/v1/servers/{globexServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "globexTool"
    And "erin" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "{globexTool}" } ] } } }
      """
    And I remember the response value "/data/id" as "globexVirtualServer"
    And I remember the response header "etag" as "globexVirtualServerEtag"
    When "alice" calls GET "/v1/virtual-servers/{globexVirtualServer}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls PATCH "/v1/virtual-servers/{globexVirtualServer}" on "mcp-gateway" with the header "If-Match" "{globexVirtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{globexVirtualServer}", "attributes": { "name": "Taken over" } } }
      """
    Then the resource of the other organization is not found
    When "alice" calls DELETE "/v1/virtual-servers/{globexVirtualServer}" on "mcp-gateway" with the header "If-Match" "{globexVirtualServerEtag}"
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/virtual-servers" on "mcp-gateway"
    Then the response lists nothing of the other organization
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "{globexTool}" } ] } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "tool_not_selectable"
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support" } } }
      """
    Then the response status is 201
    And I remember the response value "/data/id" as "acmeVirtualServer"
    And I remember the response header "etag" as "acmeVirtualServerEtag"
    When "alice" calls PATCH "/v1/virtual-servers/{acmeVirtualServer}" on "mcp-gateway" with the header "If-Match" "{acmeVirtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{acmeVirtualServer}", "attributes": { "tools": [ { "toolId": "{globexTool}" } ] } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "tool_not_selectable"
    And the outbox holds 0 events "mcp-gateway.virtual_server.updated" of "acme"
    And the outbox holds 0 events "mcp-gateway.virtual_server.updated" of "globex"
    And the outbox holds 0 events "mcp-gateway.virtual_server.deleted" of "globex"

  @operation:getCatalogVirtualServer:404 @operation:getClientSetup:404
  @operation:listCatalogVirtualServers:200
  Scenario: One tenant's catalog shows nothing of another
    Given an MCP server "jira" with the tools "search"
    And "erin" holds the permission "mcp-gateway.approve_servers"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "jira" as "globexServer"
    And "erin" calls GET "/v1/servers/{globexServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "globexTool"
    And "erin" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "{globexTool}" } ] } } }
      """
    And I remember the response value "/data/id" as "globexVirtualServer"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "erin" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response lists the resource "{globexVirtualServer}"
    When "alice" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response status is 200
    And the response lists nothing of the other organization
    And the response lists 0 resources
    When "alice" calls GET "/v1/catalog/virtual-servers?filter[search]=search" on "mcp-gateway"
    Then the response lists 0 resources
    When "alice" calls GET "/v1/catalog/virtual-servers/{globexVirtualServer}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls GET "/v1/catalog/virtual-servers/{globexVirtualServer}/client-setup" on "mcp-gateway"
    Then the resource of the other organization is not found

  @operation:deleteConnection:404 @operation:getConnection:404 @operation:listConnections:200
  Scenario: One tenant's connections are neither listed nor revoked by another
    Given an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "globexServer"
    And "erin" connected their account to the server "globexServer"
    And "erin" calls GET "/v1/connections" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "globexConnection"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "alice" calls GET "/v1/connections" on "mcp-gateway"
    Then the response status is 200
    And the response lists nothing of the other organization
    When "alice" calls GET "/v1/connections/{globexConnection}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "alice" calls DELETE "/v1/connections/{globexConnection}" on "mcp-gateway" with the header "If-Match" "*"
    Then the resource of the other organization is not found
    And the OAuth authorization server "atlas" revoked no grant
    And the outbox holds 0 events "mcp-gateway.connection.revoked" of "globex"
    When "erin" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists the resource "{globexConnection}"

  @operation:callMcp:200 @operation:callMcp:404
  Scenario: One tenant's virtual server is not reached through the MCP endpoint by another
    Given "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Globex desk", "slug": "globex-desk" } } }
      """
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "erin" sends the MCP request "server/discover" to "/v1/mcp/globex-desk" on "mcp-gateway"
    Then the response status is 200
    When "alice" sends the MCP request "server/discover" to "/v1/mcp/globex-desk" on "mcp-gateway"
    Then the resource of the other organization is not found
    And the response value "/error/data/reason" is "not_found"

  @smoke @operation:callMcp:200
  Scenario: Two tenants each reach their own virtual server under the same slug
    Given "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Globex desk", "slug": "desk", "description": "Globex" } } }
      """
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Acme desk", "slug": "desk", "description": "Acme" } } }
      """
    When "alice" sends the MCP request "server/discover" to "/v1/mcp/desk" on "mcp-gateway"
    Then the response value "/result/instructions" is "Acme"
    And the response value "/result/_meta/io.modelcontextprotocol~1serverInfo/title" is "Acme desk"
    When "erin" sends the MCP request "server/discover" to "/v1/mcp/desk" on "mcp-gateway"
    Then the response value "/result/instructions" is "Globex"
    And the response value "/result/_meta/io.modelcontextprotocol~1serverInfo/title" is "Globex desk"

  @operation:approveReidentification:404 @operation:createReidentification:404
  @operation:getReidentification:404 @operation:listReidentifications:200
  @operation:rejectReidentification:404 @operation:revealReidentification:404
  Scenario: One tenant's re-identifications are neither found, decided nor revealed by another
    Given "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.connect_accounts"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.connect_accounts"
    And "carol" holds the permission "mcp-gateway.reidentify_audit"
    And "carol" holds the permission "mcp-gateway.read_audit"
    And "frank" is a user of "globex"
    And "frank" holds the permission "mcp-gateway.use"
    And "frank" holds the permission "mcp-gateway.connect_accounts"
    And "frank" holds the permission "mcp-gateway.reidentify_audit"
    And "frank" holds the permission "mcp-gateway.read_audit"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "erin" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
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
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And I remember the latest audit record of "acme" as "acmeCall"
    And "carol" requested the re-identification "acmeRequest" of the audit record "acmeCall"
    When "frank" calls GET "/v1/reidentifications/{acmeRequest}" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "frank" calls POST "/v1/reidentifications/{acmeRequest}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Approved from another tenant." } }
      """
    Then the resource of the other organization is not found
    When "frank" calls POST "/v1/reidentifications/{acmeRequest}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Rejected from another tenant." } }
      """
    Then the resource of the other organization is not found
    When "frank" calls POST "/v1/reidentifications/{acmeRequest}/reveal" on "mcp-gateway"
    Then the resource of the other organization is not found
    When "frank" calls GET "/v1/reidentifications" on "mcp-gateway"
    Then the response lists nothing of the other organization
    When "frank" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "A record of another tenant, cited on purpose." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{acmeCall}" } ] } } } }
      """
    Then the resource of the other organization is not found
    And the outbox holds 0 events "mcp-gateway.reidentification.approved" of "acme"
    And the outbox holds 0 events "mcp-gateway.reidentification.rejected" of "acme"
    And the outbox holds 0 events "mcp-gateway.reidentification.requested" of "globex"
