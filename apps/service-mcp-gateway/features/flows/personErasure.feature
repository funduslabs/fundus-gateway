Feature: A person deleted in the platform is erased from the gateway
  The platform pseudonymises a deleted user and delivers `user.deleted`
  to the gateway, signed. In one
  transaction the gateway closes the open re-identifications of the
  person's pseudonym as `subject_erased`, revokes their grants, ends the
  kill switches that name them, revokes their connections at the target
  and deletes their tokens, each with its event, and deletes the mapping
  of their pseudonym after journalling them: audit records keep the
  pseudonym, which then leads to nobody. `mcp_gateway.person_erased`
  records the erasure with counts only. A delivery that arrives again
  changes nothing.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"
    And "alice" holds the permission "mcp_gateway.approve_servers"
    And "alice" holds the permission "mcp_gateway.use_kill_switch"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp_gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp_gateway.use"
    And "carol" holds the permission "mcp_gateway.reidentify_audit"
    And "carol" holds the permission "mcp_gateway.read_audit"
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
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And the audit record of "acme" names "bob" by a pseudonym I remember as "bobPseudonym"
    And I remember the latest audit record of "acme" as "bobCall"
    And "carol" requested the re-identification "request" of the audit record "bobCall"
    And "alice" triggered the kill switch "bobSwitch" with:
      """
      { "data": { "type": "kill-switches",
        "attributes": { "scope": "person", "reason": "Runaway requests.", "person": { "type": "user", "id": "{bob}" } } } }
      """
    And the outbox of "acme" delivered everything

  @operation:createReidentification:409 @operation:listKillSwitches:200 @operation:listPermissions:200
  @operation:receivePlatformEvent:204 @event:mcp_gateway.kill_switch_released
  @event:mcp_gateway.permission_revoked @event:mcp_gateway.person_erased
  @event:mcp_gateway.reidentification_closed @event:user.deleted
  Scenario: A deleted person loses their grants, kill switches and pseudonym
    When the platform delivers "user.deleted" for "bob"
    Then the response status is 204
    And the response has no body
    And the platform received the event "mcp_gateway.person_erased" with:
      """
      { "source": "fundus-mcp-gateway", "tenantId": "{acme}", "actor": { "type": "system", "id": "fundus-mcp-gateway" },
        "data": { "grantCount": 1, "killSwitchCount": 1, "connectionCount": 0, "reidentificationCount": 1 } }
      """
    And the platform received the event "mcp_gateway.permission_revoked" with:
      """
      { "actor": { "type": "system" }, "data": { "permissionId": "{bobJira}", "subjectId": "{bob}" } }
      """
    And the platform received the event "mcp_gateway.kill_switch_released" with:
      """
      { "actor": { "type": "system" }, "data": { "killSwitchId": "{bobSwitch}", "scope": "person" } }
      """
    And the platform received the event "mcp_gateway.reidentification_closed" with:
      """
      { "actor": { "type": "system" }, "data": { "reidentificationId": "{request}", "reason": "subject_erased" } }
      """
    Given the outbox of "acme" delivered everything
    Then SpiceDB has no relationship "mcp_gateway/server:{jiraServer}#tool_grantee@user:{bob}"
    And SpiceDB has no relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}"
    When "alice" calls GET "/v1/kill-switches" on "mcp-gateway"
    Then the response lists 0 resources
    When "alice" calls GET "/v1/permissions?filter[server]={jiraServer}" on "mcp-gateway"
    Then the response lists 0 resources
    When "carol" calls POST "/v1/reidentifications" on "mcp-gateway" with:
      """
      { "data": { "type": "reidentifications",
        "attributes": { "reason": "Suspected data exfiltration through the ticket search." },
        "relationships": { "auditRecords": { "data": [ { "type": "audit-records", "id": "{bobCall}" } ] } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "subject_erased"

  @operation:receivePlatformEvent:204 @event:mcp_gateway.person_erased @event:user.deleted
  Scenario: A delivery that arrives again is accepted and changes nothing
    Given the platform delivers "user.deleted" for "bob"
    When the platform delivers the last event again
    Then the response status is 204
    And the outbox holds 1 event "mcp_gateway.person_erased" of "acme"
    And the gateway handled 1 delivery of "acme"

  @operation:receivePlatformEvent:204 @event:user.deleted
  Scenario: The deletion of a person in an organization without the gateway's license changes nothing
    Given the organization "globex" holds no license of "mcp-gateway"
    And "gina" is a user of "globex"
    When the platform delivers "user.deleted" for "gina"
    Then the response status is 204
    And the gateway handled 0 deliveries of "globex"
    And the outbox holds 0 events "mcp_gateway.person_erased" of "globex"
