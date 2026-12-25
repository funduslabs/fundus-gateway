Feature: Reveal a re-identification
  After a second person approved it, the requester sees once, within the
  reveal window, who is behind the pseudonym: the user id, the display
  name the platform shows them, and the client of each cited record, its label with the client behind it. The reveal emits `mcp-gateway.pseudonym.reidentified`
  with the approval id only. Nobody else sees the identity, and it is
  written into no event.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.reidentify_audit"
    And "carol" holds the permission "mcp-gateway.read_audit"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.reidentify_audit"
    And "dave" holds the permission "mcp-gateway.read_audit"
    And "erin" is a user of "acme"
    And "erin" holds the permission "mcp-gateway.use"
    And "erin" holds the permission "mcp-gateway.read_audit"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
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
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" through the application "desktop" with the arguments '{"query": "q3 numbers"}'
    And the audit record of "acme" names "bob" by a pseudonym I remember as "bobPseudonym"
    And I remember the latest audit record of "acme" as "bobCall"
    And "carol" requested the re-identification "request" of the audit record "bobCall"

  @operation:revealReidentification:200 @operation:revealReidentification:409
  @event:mcp-gateway.pseudonym.reidentified
  Scenario: The requester sees the identity once
    Given "dave" approved the re-identification "request"
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response header "cache-control" is "no-store"
    And the response value "/meta/identity/userId" is "{bob}"
    And the response value "/meta/identity/clients/0/auditRecordId" is "{bobCall}"
    And the response value "/meta/identity/clients/0/client" is "Client 1"
    And the response value "/meta/identity/clients/0/clientId" is "{desktop}"
    And the response value "/data/attributes/status" is "revealed"
    And the response has the value "/data/attributes/revealedAt"
    And I remember the response value "/data/id" as "revealed"
    And the platform received the event "mcp-gateway.pseudonym.reidentified" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{carol}" } }
      """
    And no event of "acme" in the outbox holds "{bob}"
    And no event of "acme" in the outbox holds "{bobPseudonym}"
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "already_revealed"
    And the response matches the documented schema
    And the response does not contain "{bob}"
    And the outbox holds 1 event "mcp-gateway.pseudonym.reidentified" of "acme"

  @operation:revealReidentification:200
  Scenario: A cited call from the console names the console, which is nobody's client
    Given "erin" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And I remember the latest audit record of "acme" as "consoleCall"
    And "carol" requested the re-identification "consoleRequest" of the audit record "consoleCall"
    And "dave" approved the re-identification "consoleRequest"
    When "carol" calls POST "/v1/reidentifications/{consoleRequest}/reveal" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/meta/identity/clients/0/client" is "Console"
    And the response value "/meta/identity/clients/0/clientId" is "platform"

  @operation:revealReidentification:200 @operation:revealReidentification:409
  @event:mcp-gateway.pseudonym.reidentified
  Scenario: Two reveals at once disclose the identity once
    Given "dave" approved the re-identification "request"
    When "carol" reveals the re-identification "request" twice at once
    Then the concurrent answers are "200,409"
    And the outbox holds 1 event "mcp-gateway.pseudonym.reidentified" of "acme"

  @operation:getReidentification:200 @operation:revealReidentification:403
  Scenario: The approver does not see the identity
    Given "dave" approved the re-identification "request"
    When "dave" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "not_requester"
    And the response matches the documented schema
    And the response does not contain "{bob}"
    When "dave" calls GET "/v1/reidentifications/{request}" on "mcp-gateway"
    Then the response does not contain "{bob}"

  @operation:revealReidentification:409
  Scenario: A request that is not approved reveals nothing
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "reidentification_not_approved"
    And the response does not contain "{bob}"
    And the outbox holds 0 events "mcp-gateway.pseudonym.reidentified" of "acme"

  @operation:revealReidentification:409
  Scenario: After the reveal window nothing is revealed
    Given "dave" approved the re-identification "request"
    And the re-identification "request" of "acme" is past its deadline
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" matches "^(reveal_window_closed|reidentification_not_approved)$"
    And the response does not contain "{bob}"

  @operation:revealReidentification:409 @event:mcp-gateway.reidentification.closed
  Scenario: The person behind an erased pseudonym is not revealed
    Given "dave" approved the re-identification "request"
    And the person behind the pseudonym "bobPseudonym" of "acme" was erased
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "subject_erased"
    And the response does not contain "{bob}"
    And the platform received the event "mcp-gateway.reidentification.closed" with:
      """
      { "data": { "reidentificationId": "{request}", "reason": "subject_erased" } }
      """
    And the outbox holds 0 events "mcp-gateway.pseudonym.reidentified" of "acme"

  @operation:revealReidentification:404
  Scenario: A request that does not exist is not found
    When "carol" calls POST "/v1/reidentifications/0193a000-0000-700a-8000-000000000000/reveal" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

  Scenario Outline: A person without both permissions is refused before the request is looked up
    When "erin" calls POST "/v1/reidentifications/<id>/reveal" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema
    And the response does not contain "{bob}"

    @operation:revealReidentification:403
    Examples:
      | id                             |
      | {request}                      |
      | 0193a000-0000-700a-8000-000000000000 |

  Scenario Outline: A service account, which cannot hold mcp-gateway.reidentify_audit, is refused before the request is looked up
    Given "auditor" is a service account of "acme"
    And "auditor" holds the permission "mcp-gateway.use"
    And "auditor" holds the permission "mcp-gateway.read_audit"
    When "auditor" calls POST "/v1/reidentifications/<id>/reveal" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:revealReidentification:403
    Examples:
      | id                             |
      | {request}                      |
      | 0193a000-0000-700a-8000-000000000000 |

  @operation:revealReidentification:200
  Scenario: An application acting for the requester reveals the identity for her
    Given "dave" approved the re-identification "request"
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway" through the application "agent"
    Then the response status is 200
    And the response value "/meta/identity/userId" is "{bob}"
    And the response value "/data/attributes/status" is "revealed"

  @operation:revealReidentification:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/reidentifications/{request}/reveal" on the gateway
    Then the response status is 401
    And the response matches the documented schema
