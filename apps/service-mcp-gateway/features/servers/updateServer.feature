Feature: Update a server
  The name, description, owner and URL of a server change with `If-Match`.
  A new URL is a new definition: the tools are discovered
  again at it, the server needs approval again, and the stored tools follow
  the new list by name, so a tool listed again keeps its id and exposed
  name. Changing a server needs `mcp_gateway/server#manage`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "server"

  @smoke @operation:updateServer:200 @event:mcp-gateway.server.updated
  Scenario: An administrator renames a server and hands it to a team
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": {
        "name": "Jira Cloud", "owner": { "type": "team", "id": "0193a000-0000-7000-8000-000000000011" } } } }
      """
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response value "/data/attributes/name" is "Jira Cloud"
    And the response value "/data/attributes/owner/type" is "team"
    And the response value "/data/attributes/status" is "pending_approval"
    And I remember the response header "etag" as "renamedEtag"
    And the value "renamedEtag" differs from the value "serverEtag"
    And the platform received the event "mcp-gateway.server.updated" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": { "serverId": "{server}", "changedFields": ["name", "owner"] } }
      """
    And the MCP server "jira" received 1 request

  @operation:listServerTools:200 @operation:updateServer:200 @event:mcp-gateway.server.updated
  Scenario: A new URL discovers the tools again and the stored tools follow by name
    Given "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "createIssue"
    And I remember the response value "/data/1/id" as "search"
    And the relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}" exists
    And an MCP server "jira2" with the tools "search, archive" described as "Moved to the new URL."
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{jira2}" } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/url" is "{jira2}"
    And the response value "/data/attributes/status" is "pending_approval"
    And the platform received the event "mcp-gateway.server.updated" with:
      """
      { "data": { "serverId": "{server}", "changedFields": ["url"] } }
      """
    And the MCP server "jira2" received 1 request
    When "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    Then the response lists 2 resources
    And the response value "/data/0/attributes/exposedName" is "jira__archive"
    And the response value "/data/1/id" is "{search}"
    And the response value "/data/1/attributes/exposedName" is "jira__search"
    And the response value "/data/1/attributes/description" is "Moved to the new URL."
    And SpiceDB has no relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"
    And I remember the response value "/data/0/id" as "archive"
    And SpiceDB has the relationship "mcp_gateway/tool:{archive}#server@mcp_gateway/server:{server}"
    And SpiceDB has the relationship "mcp_gateway/tool:{search}#server@mcp_gateway/server:{server}"
    And SpiceDB has no relationship "mcp_gateway/tool:{createIssue}#server@mcp_gateway/server:{server}"
    And SpiceDB has no relationship "mcp_gateway/tool:{createIssue}#tenant@tenant:{acme}"

  @operation:listServerTools:200 @operation:updateServer:200
  Scenario: A new URL whose server wants a credential leaves the server waiting for its discovery
    Given an MCP server "vault" that wants a token and has the tools "read"
    And "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Vault", "url": "{jira}", "prefix": "vault",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "secret_reference" } } }
      """
    And I remember the response value "/data/id" as "vaultServer"
    And I remember the response header "etag" as "vaultEtag"
    When "alice" calls PATCH "/v1/servers/{vaultServer}" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "servers", "id": "{vaultServer}", "attributes": { "url": "{vault}" } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "configure_credentials"
    When "alice" calls GET "/v1/servers/{vaultServer}/tools" on "mcp-gateway"
    Then the response lists 0 resources

  @operation:updateServer:200 @operation:updateServer:400
  Scenario: Nothing changes when the document holds the current values
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "prefix": "jira" } } }
      """
    Then the response status is 400
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "name": "The jira server", "url": "{jira}" } } }
      """
    Then the response status is 200
    And the response header "etag" is "{serverEtag}"
    And the outbox holds 0 events "mcp-gateway.server.updated" of "acme"
    And the MCP server "jira" received 1 request

  Scenario Outline: A URL the server cannot be discovered at changes nothing
    Given an MCP server "vault" that wants a token and has the tools "read"
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "<url>" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "<code>"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.updated" of "acme"
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response header "etag" is "{serverEtag}"

    @operation:getServer:200 @operation:updateServer:422
    Examples:
      | url                     | code               |
      | {vault}                 | discovery_failed   |
      | http://127.0.0.1:1/mcp  | discovery_failed   |
      | http://169.254.169.254/ | server_url_refused |

  @operation:getServer:200 @operation:updateServer:200 @operation:updateServer:412
  @event:mcp-gateway.server.updated
  Scenario: A URL committed while the tools were discovered wins over the slower change
    Given an MCP server "slow" that answers its tool list after 2000 ms with the tools "search"
    And an MCP server "fast" with the tools "search"
    When "alice" starts PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{slow}" } } }
      """
    And the MCP server "slow" has received a request
    And "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{fast}" } } }
      """
    Then the response status is 200
    And the request I started answers 412
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/url" is "{fast}"
    And the outbox holds 1 event "mcp-gateway.server.updated" of "acme"

  Scenario Outline: An invalid URL is refused
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "<url>" } } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/data/attributes/url"
    And the outbox holds 0 events "mcp-gateway.server.updated" of "acme"

    @operation:updateServer:400
    Examples:
      | url                  |
      | not a url            |
      | {jira}?token=secret  |

  @operation:updateServer:412 @event:mcp-gateway.server.updated
  Scenario: A change based on an old version is refused
    Given "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "description": "First" } } }
      """
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "description": "Second" } } }
      """
    Then the response status is 412
    And the response value "/errors/0/code" is "precondition_failed"
    And the response matches the documented schema
    And the outbox holds 1 event "mcp-gateway.server.updated" of "acme"

  @operation:updateServer:428
  Scenario: A change without If-Match is refused
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "name": "Jira" } } }
      """
    Then the response status is 428
    And the response value "/errors/0/code" is "precondition_required"
    And the response matches the documented schema

  @operation:updateServer:422
  Scenario: A document that names another server is refused
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "0193a000-0000-7001-8000-000000000000", "attributes": { "name": "Jira" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "validation_failed"

  Scenario Outline: A server that does not exist or may not be changed is not found
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls PATCH "/v1/servers/<id>" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "<id>", "attributes": { "name": "Jira" } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.updated" of "acme"

    @operation:updateServer:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7001-8000-000000000000 |
      | bob    | {server}                       |

  @operation:listApprovals:200 @operation:updateServer:200
  Scenario: A new URL withdraws the open approval request and opens one for the new tools
    Given "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "firstApproval"
    And an MCP server "jira2" with the tools "search, archive"
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{jira2}" } } }
      """
    Then the response status is 200
    When "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    Then the response lists 2 resources
    And the response value "/data/0/attributes/status" is "pending"
    And the response value "/data/0/attributes/reason" is "The server's URL changed."
    And the response value "/data/0/attributes/snapshot/url" is "{jira2}"
    And the response value "/data/0/attributes/snapshot/tools/0/name" is "archive"
    And the response value "/data/1/id" is "{firstApproval}"
    And the response value "/data/1/attributes/status" is "withdrawn"
    And the response value "/data/1/attributes/withdrawalReason" is "The server's URL changed."

  @operation:getApproval:200 @operation:updateServer:200
  Scenario: A new URL of an approved server withdraws the approval of the server and its tools
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    And "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/1/id" as "search"
    And SpiceDB has the relationship "mcp_gateway/tool:{search}#approved@mcp_gateway/gateway:{acme}"
    And "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    And I remember the response header "etag" as "approvedEtag"
    And an MCP server "jira2" with the tools "search"
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{approvedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{jira2}" } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/status" is "pending_approval"
    And SpiceDB has no relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"
    And SpiceDB has no relationship "mcp_gateway/tool:{search}#approved@mcp_gateway/gateway:{acme}"
    When "alice" calls GET "/v1/approvals/{approval}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "approved"

  @operation:updateServer:200 @event:mcp-gateway.server.blocked @event:mcp-gateway.server.unblocked
  Scenario: An approver blocks an approved server and unblocks it again
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    And "bob" calls GET "/v1/servers/{server}" on "mcp-gateway"
    And I remember the response header "etag" as "approvedEtag"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{approvedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "status": "blocked" } } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "blocked"
    And I remember the response header "etag" as "blockedEtag"
    And the platform received the event "mcp-gateway.server.blocked" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{bob}" }, "data": { "serverId": "{server}" } }
      """
    And SpiceDB has no relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{blockedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "status": "blocked" } } }
      """
    Then the response status is 200
    And the response header "etag" is "{blockedEtag}"
    And the outbox holds 1 event "mcp-gateway.server.blocked" of "acme"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{blockedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "status": "approved" } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/status" is "approved"
    And the platform received the event "mcp-gateway.server.unblocked" with:
      """
      { "actor": { "type": "user", "id": "{bob}" }, "data": { "serverId": "{server}" } }
      """
    And SpiceDB has the relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"

  @operation:getServer:200 @operation:updateServer:200 @event:mcp-gateway.server.blocked
  Scenario: The reason of a block or an unblock stays with the server, not in the event
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    And "bob" calls GET "/v1/servers/{server}" on "mcp-gateway"
    And the response value "/data/attributes/statusReason" is "null"
    And I remember the response header "etag" as "approvedEtag"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{approvedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "status": "blocked", "reason": "  The vendor reported a leak.  " } } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/statusReason" is "The vendor reported a leak."
    And I remember the response header "etag" as "blockedEtag"
    And the platform received the event "mcp-gateway.server.blocked" with:
      """
      { "actor": { "type": "user", "id": "{bob}" }, "data": { "serverId": "{server}" } }
      """
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/statusReason" is "The vendor reported a leak."
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{blockedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "status": "approved", "reason": "The vendor fixed it." } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/statusReason" is "The vendor fixed it."
    And I remember the response header "etag" as "unblockedEtag"
    And an MCP server "jira2" with the tools "search"
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{unblockedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{jira2}" } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/status" is "pending_approval"
    And the response value "/data/attributes/statusReason" is "null"

  Scenario Outline: A status the server cannot reach from its status is refused
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "status": "<status>" } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "server_status_transition_forbidden"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.blocked" of "acme"
    And the outbox holds 0 events "mcp-gateway.server.unblocked" of "acme"
    And SpiceDB has no relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"

    @operation:updateServer:409
    Examples:
      | status   |
      | blocked  |
      | approved |

  Scenario Outline: A status that is not settable or not alone is refused
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": <attributes> } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/data/attributes/status"

    @operation:updateServer:400
    Examples:
      | attributes                                 |
      | { "status": "rejected" }                    |
      | { "status": "pending_approval" }            |
      | { "status": "blocked", "name": "Blocked" }  |

  Scenario Outline: A reason without a status, out of bounds or unstorable is refused
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": <attributes> } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/data/attributes/reason"
    And the outbox holds 0 events "mcp-gateway.server.blocked" of "acme"

    @operation:updateServer:400
    Examples:
      | attributes                                   |
      | { "name": "Jira", "reason": "Renamed." }     |
      | { "status": "blocked", "reason": "   " }     |
      | { "status": "blocked", "reason": "a\u0000b" } |

  @operation:updateServer:200 @event:mcp-gateway.server.observe_mode_changed
  Scenario: An approver switches observe mode on and off
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "isObserved": true } } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/isObserved" is "true"
    And the response value "/data/attributes/status" is "pending_approval"
    And I remember the response header "etag" as "observedEtag"
    And the value "observedEtag" differs from the value "serverEtag"
    And the platform received the event "mcp-gateway.server.observe_mode_changed" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{bob}" }, "data": { "serverId": "{server}", "isObserved": true } }
      """
    And SpiceDB has the relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{observedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "isObserved": true } } }
      """
    Then the response status is 200
    And the response header "etag" is "{observedEtag}"
    And the outbox holds 1 event "mcp-gateway.server.observe_mode_changed" of "acme"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{observedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "isObserved": false } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/isObserved" is "false"
    And the platform received the event "mcp-gateway.server.observe_mode_changed" with:
      """
      { "actor": { "type": "user", "id": "{bob}" }, "data": { "serverId": "{server}", "isObserved": false } }
      """
    And SpiceDB has no relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}"

  @operation:updateServer:200 @event:mcp-gateway.server.observe_mode_changed
  Scenario: Repeating a switch repairs a lost observe-mode relationship
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    And "bob" switched observe mode of "{server}" "on"
    And SpiceDB lost the relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}"
    And "bob" calls GET "/v1/servers/{server}" on "mcp-gateway"
    And I remember the response header "etag" as "observedEtag"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{observedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "isObserved": true } } }
      """
    Then the response status is 200
    And the response header "etag" is "{observedEtag}"
    And SpiceDB has the relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}"
    And the outbox holds 1 event "mcp-gateway.server.observe_mode_changed" of "acme"

  @operation:getServer:200
  Scenario: A new server enforces its grants
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/isObserved" is "false"
    And SpiceDB has no relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}"

  Scenario Outline: Observe mode is changed on its own
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": <attributes> } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/data/attributes/isObserved"
    And the outbox holds 0 events "mcp-gateway.server.observe_mode_changed" of "acme"

    @operation:updateServer:400
    Examples:
      | attributes                                 |
      | { "isObserved": true, "name": "Observed" } |
      | { "isObserved": "yes" }                    |

  @operation:updateServer:404
  Scenario: An administrator who may not approve cannot switch observe mode
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "isObserved": true } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the outbox holds 0 events "mcp-gateway.server.observe_mode_changed" of "acme"
    And SpiceDB has no relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}"

  @operation:updateServer:404
  Scenario: An administrator who may not approve cannot block a server
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "status": "blocked" } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"

  @operation:updateServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call PATCH "/v1/servers/{server}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
