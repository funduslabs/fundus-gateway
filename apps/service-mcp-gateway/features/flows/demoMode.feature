Feature: What connects a system of one's own is off in demos
  A demo is a tenant with invented data. The gateway declares two features as
  off in demos: `connect_servers` (register a server, change its URL, store
  its credentials) and `connect_accounts` (connect one's own account). Every
  operation that offers one asks the platform for it by name, after the
  permission check and before anything is called or stored: `403`
  `feature_off_in_demo` in a demo, `503` `demo_mode_unknown` while the
  platform does not say whether it is one. What was there before goes on
  working, and every other tenant has every feature.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.connect_accounts"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "own" with the tools "search, get_issue, create_issue"

  @smoke @operation:createServer:403
  Scenario Outline: Nobody registers a server in a demo, <way>, and nothing is called
    Given the organization "acme" is a demo
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": { "owner": { "type": "user", "id": "{alice}" }, <attributes> } } }
      """
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "feature_off_in_demo"
    And the MCP server "own" received 0 requests
    And the outbox holds 0 events "mcp-gateway.server.registered" of "acme"
    When "alice" calls GET "/v1/servers" on "mcp-gateway"
    Then the response lists 0 resources

    Examples:
      | way                        | attributes                                                                                                     |
      | by its URL                 | "name": "Own", "url": "{own}", "prefix": "own", "credentialMode": "none"                                       |
      | from a template            | "template": { "id": "stub-tracker", "variables": { "port": "{ownPort}" } }                                    |
      | with a name to be resolved | "name": "Own", "url": "https://own.example.invalid/mcp", "prefix": "own", "credentialMode": "oauth_per_person" |

  @operation:createServer:503
  Scenario: Nobody registers a server while the platform does not say whether it is a demo
    Given the platform does not say whether the organization "acme" is a demo
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": { "owner": { "type": "user", "id": "{alice}" },
        "name": "Own", "url": "{own}", "prefix": "own", "credentialMode": "none" } } }
      """
    Then the response status is 503
    And the response matches the documented schema
    And the response value "/errors/0/code" is "demo_mode_unknown"
    And the MCP server "own" received 0 requests

  @operation:createServer:403
  Scenario: A missing permission is told before the demo mode is asked for
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And the platform does not say whether the organization "acme" is a demo
    When "bob" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": { "owner": { "type": "user", "id": "{bob}" },
        "name": "Own", "url": "{own}", "prefix": "own", "credentialMode": "none" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"

  @operation:createServer:201
  Scenario: A demo next to it changes nothing for another organization
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And the organization "globex" is a demo
    When "alice" registered the MCP server "own" as "ownServer"
    Then the MCP server "own" received 1 request

  @operation:updateServer:200 @operation:updateServer:403 @operation:updateServer:503
  Scenario: The URL of a server stays in a demo, its name, status and tools go on
    Given an MCP server "example" with the tools "read"
    And "alice" registered the MCP server "example" as "exampleServer"
    And the organization "acme" is a demo
    When "alice" calls PATCH "/v1/servers/{exampleServer}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{exampleServer}", "attributes": { "name": "Mine", "url": "{own}" } } }
      """
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "feature_off_in_demo"
    And the MCP server "own" received 0 requests
    When "alice" calls PATCH "/v1/servers/{exampleServer}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{exampleServer}", "attributes": { "name": "Renamed", "url": "{example}" } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/name" is "Renamed"
    And the response value "/data/attributes/url" is "{example}"
    And the response value "/data/attributes/status" is "approved"
    When "alice" calls PATCH "/v1/servers/{exampleServer}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{exampleServer}", "attributes": { "status": "blocked", "reason": "Try it." } } }
      """
    Then the response status is 200
    # The definition checks still read the tools of the server that is there.
    Given the MCP server "example" now lists the tools "read, write"
    Then "alice" waits until GET "/v1/servers/{exampleServer}/tools?sort=name" on "mcp-gateway" has the value "write" at "/data/1/attributes/name"
    Given the platform does not say whether the organization "acme" is a demo
    When "alice" calls PATCH "/v1/servers/{exampleServer}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{exampleServer}", "attributes": { "url": "{own}" } } }
      """
    Then the response status is 503
    And the response matches the documented schema
    And the response value "/errors/0/code" is "demo_mode_unknown"
    And the MCP server "own" received 0 requests

  @operation:updateServerCredentials:200 @operation:updateServerCredentials:403 @operation:updateServerCredentials:503
  Scenario: In a demo nobody stores a credential, and one can be removed
    Given an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And an MCP server "vault" that wants a token and has the tools "read"
    And "alice" registered the MCP server "vault" with the credential mode "secret_reference" as "vaultServer"
    And the organization "acme" is a demo
    When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "secret://mcp/OWN", "injection": "authorization_bearer" } } }
      """
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "feature_off_in_demo"
    When "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": {
        "issuer": "https://login.example.com", "clientId": "own", "tokenEndpointAuthMethod": "none" } } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "feature_off_in_demo"
    When "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": null } } }
      """
    Then the response status is 200
    Given the platform does not say whether the organization "acme" is a demo
    When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "secret://mcp/OWN", "injection": "authorization_bearer" } } }
      """
    Then the response status is 503
    And the response matches the documented schema
    And the response value "/errors/0/code" is "demo_mode_unknown"
    And the outbox holds 0 events "mcp-gateway.server.credentials_changed" of "acme"

  @operation:createConnectionAuthorization:403 @operation:createConnectionAuthorization:503
  @operation:completeConnectionAuthorization:403 @operation:completeConnectionAuthorization:503
  Scenario: Nobody connects an account in a demo, also with an authorization from before
    Given an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And the organization "acme" is a demo
    When "alice" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "feature_off_in_demo"
    And the OAuth authorization server "atlas" registered 0 clients
    When "alice" calls GET "/v1/connection-authorizations/callback/{wikiServer}?state=x&code=y" on "mcp-gateway"
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "feature_off_in_demo"
    Given the platform does not say whether the organization "acme" is a demo
    When "alice" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 503
    And the response matches the documented schema
    And the response value "/errors/0/code" is "demo_mode_unknown"
    When "alice" calls GET "/v1/connection-authorizations/callback/{wikiServer}?state=x&code=y" on "mcp-gateway"
    Then the response status is 503
    And the response matches the documented schema
    And the response value "/errors/0/code" is "demo_mode_unknown"
    And the OAuth authorization server "atlas" registered 0 clients
    And the OAuth authorization server "atlas" received 0 token requests with the grant "authorization_code"

  @operation:callMcp:200
  Scenario: A connection from before the demo mode goes on working and is renewed
    Given an OAuth authorization server "atlas" whose access tokens live 3600 seconds
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And "alice" connected their account to the server "wikiServer"
    And "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And the organization "acme" is a demo
    When "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    Then the response status is 200
    Given "alice" created the virtual server "knowledge" with every tool of "{wikiServer}"
    And "alice" granted the permission "aliceWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    When "alice" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    Given the OAuth authorization server "atlas" expired every access token
    When "alice" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    And "alice" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the last tools/call request of the MCP server "wiki" carried an access token of "alice" from "atlas"

  @operation:applyRecommendedPermissions:200 @operation:listTemplates:200
  Scenario: The catalog templates stay readable and recommended permissions apply in a demo, which reaches no new target
    Given "alice" registered the MCP server "own" from the template "stub-tracker" as "server"
    And the organization "acme" is a demo
    When "alice" calls GET "/v1/templates" on "mcp-gateway"
    Then the response status is 200
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    And I remember the response header "ETag" as "recommendationsEtag"
    And "alice" calls POST "/v1/servers/{server}/apply-recommended-permissions" on "mcp-gateway" with the header "If-Match" "{recommendationsEtag}" and:
      """
      { "data": { "type": "recommended-permission-applications", "attributes": { "grants": [
        { "recommendation": "read", "grantees": [ { "type": "user", "id": "{alice}" } ] } ] } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/url" is "{own}"
