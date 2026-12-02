Feature: Configure the credential of a server
  The platform team offers servers without personal tokens: the gateway
  keeps a secret reference to a vault, never a value, resolves it with the
  secret providers of its configuration for every upstream request and
  sends the credential as `Authorization: Bearer` or in a named header
  (ADR 0019). The value appears in no response, log, event or stored
  record, and the client's own token never reaches the server. A server
  that waited for its credential is discovered with it.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "vault" that wants a token and has the tools "read, write"
    And "alice" registered the MCP server "vault" with the credential mode "secret_reference" as "server"
    And "alice" calls GET "/v1/servers/{server}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "credentialsEtag"

  Scenario: A server waiting for its credential is discovered with it and then waits for approval
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "configure_credentials"
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response has the header "etag"
    And the response value "/data/attributes/reference" is "vault://secret/mcp/vault#token"
    And the response value "/data/attributes/injection" is "authorization_bearer"
    And the response value "/data/attributes/headerName" is "null"
    And the response value "/data/attributes/updatedAt" matches "^\d{4}-"
    And the last request of the MCP server "vault" carried the header "Authorization" with "Bearer token-of-vault"
    And the platform received the event "mcp_gateway.server_credentials_changed" with:
      """
      { "source": "fundus-mcp-gateway", "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" },
        "data": { "serverId": "{server}", "credentialKind": "shared" } }
      """
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "pending_approval"
    And the response value "/data/attributes/discoveryNextStep" is "null"
    When "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    Then the response lists 2 resources
    And I remember the response value "/data/0/id" as "read"
    And SpiceDB has the relationship "mcp_gateway/tool:{read}#server@mcp_gateway/server:{server}"
    When "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/status" is "pending"
    And the response value "/data/0/attributes/reason" is "The server's credential was configured."
    And the response value "/data/0/attributes/warnings/0" is "shared_credential"
    And the gateway's log does not contain "token-of-vault"
    And no response of the scenario contains "token-of-vault"
    And no event or message of the outbox contains "token-of-vault"

  Scenario: The credential is sent in a named header
    Given "alice" holds the permission "mcp_gateway.approve_servers"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "secret_reference" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "jiraEtag"
    When "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "{jiraEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": {
        "reference": "vault://secret/mcp/jira#token", "injection": "header", "headerName": "X-API-Key" } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/injection" is "header"
    And the response value "/data/attributes/headerName" is "X-API-Key"
    And the MCP server "jira" receives a request with the header "X-API-Key" "token-of-jira"
    And no request of the MCP server "jira" carried the header "Authorization"
    And the gateway's log does not contain "token-of-jira"
    And no response of the scenario contains "token-of-jira"

  Scenario: A new URL never receives the credential configured for the old one
    Given an MCP server "jira" with the tools "search"
    And an MCP server "jiranext" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "secret_reference" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "jiraEtag"
    And "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "{jiraEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": {
        "reference": "vault://secret/mcp/jira#token", "injection": "authorization_bearer" } } }
      """
    When "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "url": "{jiranext}" } } }
      """
    Then the response status is 200
    And the MCP server "jiranext" received 1 request
    And no request of the MCP server "jiranext" carried the header "Authorization"
    And the platform received the event "mcp_gateway.server_credentials_changed" with:
      """
      { "data": { "serverId": "{jiraServer}", "credentialKind": "none" } }
      """
    When "alice" calls GET "/v1/servers/{jiraServer}/credentials" on "mcp-gateway"
    Then the response value "/data/attributes/reference" is "null"

  Scenario: A configuration read for the old URL cannot set a credential for the new one
    Given an MCP server "jira" with the tools "search"
    And an MCP server "jiranext" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "secret_reference" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "jiraEtag"
    And "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "url": "{jiranext}" } } }
      """
    When "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "{jiraEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": {
        "reference": "vault://secret/mcp/jira#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 412
    And no request of the MCP server "jiranext" carried the header "Authorization"
    And the outbox holds 0 events "mcp_gateway.server_credentials_changed" of "acme"

  Scenario: The definition checks of an approved server send its credential
    Given "alice" holds the permission "mcp_gateway.approve_servers"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "secret_reference" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "jiraEtag"
    When "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "{jiraEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": {
        "reference": "vault://secret/mcp/jira#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 200
    And the MCP server "jira" receives a request with the header "Authorization" "Bearer token-of-jira"
    And the gateway's log does not contain "token-of-jira"

  Scenario Outline: A secret of Azure Key Vault and a dynamic secret of Vault resolve as well
    Given an MCP server "<server>" that wants the token "token-of-vault" and has the tools "read"
    And "alice" registered the MCP server "<server>" with the credential mode "<mode>" as "other"
    And "alice" calls GET "/v1/servers/{other}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "otherEtag"
    When "alice" calls PATCH "/v1/servers/{other}/credentials" on "mcp-gateway" with the header "If-Match" "{otherEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{other}", "attributes": {
        "reference": "<reference>", "injection": "authorization_bearer" } } }
      """
    Then the response status is 200
    And the last request of the MCP server "<server>" carried the header "Authorization" with "Bearer token-of-vault"

    Examples:
      | server  | mode             | reference                              |
      | azure   | secret_reference | azkv://fundus-test/vault-token         |
      | dynamic | dynamic_secret   | vault://database/creds/vault#password  |

  Scenario: Removing the credential leaves the server as it is
    Given "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    And I remember the response header "etag" as "configuredEtag"
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{configuredEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": { "reference": null } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/reference" is "null"
    And the response value "/data/attributes/injection" is "null"
    And the outbox holds 2 events "mcp_gateway.server_credentials_changed" of "acme"
    And the platform received the event "mcp_gateway.server_credentials_changed" with:
      """
      { "data": { "serverId": "{server}", "credentialKind": "none" } }
      """
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "pending_approval"

  Scenario: Nothing changes when the document holds the current configuration
    Given "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    And I remember the response header "etag" as "configuredEtag"
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{configuredEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 200
    And the response header "etag" is "{configuredEtag}"
    And the outbox holds 1 event "mcp_gateway.server_credentials_changed" of "acme"

  Scenario Outline: A reference that does not resolve changes nothing
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "reference": "<reference>", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response matches the documented schema
    And the response value "/errors/0/code" is "<code>"
    And no request of the MCP server "vault" carried the header "Authorization"
    And the outbox holds 0 events "mcp_gateway.server_credentials_changed" of "acme"

    Examples:
      | reference                              | code                    |
      | vault://secret/mcp/unknown#token       | credential_unavailable  |
      | vault://secret/mcp/other-tenant#token  | credential_unavailable  |
      | vault://secret/mcp/broken#token        | credential_unavailable  |
      | azkv://unknown-vault/token             | credential_unavailable  |

  Scenario: A dynamic secret is one of Vault
    Given an MCP server "dynamic" that wants the token "token-of-vault" and has the tools "read"
    And "alice" registered the MCP server "dynamic" with the credential mode "dynamic_secret" as "other"
    And "alice" calls GET "/v1/servers/{other}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "otherEtag"
    When "alice" calls PATCH "/v1/servers/{other}/credentials" on "mcp-gateway" with the header "If-Match" "{otherEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{other}", "attributes": {
        "reference": "azkv://fundus-test/vault-token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "secret_provider_missing"
    And the response value "/errors/0/source/pointer" is "/data/attributes/reference"

  Scenario: A server that refuses the credential is not configured
    Given an MCP server "strict" that wants the token "another-token" and has the tools "read"
    And "alice" registered the MCP server "strict" with the credential mode "secret_reference" as "other"
    And "alice" calls GET "/v1/servers/{other}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "otherEtag"
    When "alice" calls PATCH "/v1/servers/{other}/credentials" on "mcp-gateway" with the header "If-Match" "{otherEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{other}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/detail" matches "refused the configured credential"
    When "alice" calls GET "/v1/servers/{other}/credentials" on "mcp-gateway"
    Then the response value "/data/attributes/reference" is "null"
    And the gateway's log does not contain "token-of-vault"

  Scenario Outline: An incomplete or malformed configuration is refused
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": <attributes> } }
      """
    Then the response status is 400
    And the response matches the documented schema
    And the response value "/errors/0/source/pointer" is "<pointer>"

    Examples:
      | attributes                                                                                     | pointer                       |
      | { "reference": "s3cr3t-value", "injection": "authorization_bearer" }                           | /data/attributes/reference    |
      | { "reference": "vault://secret/mcp/vault#token" }                                              | /data/attributes/injection    |
      | { "reference": "vault://secret/mcp/vault#token", "injection": "header" }                       | /data/attributes/headerName   |
      | { "reference": "vault://secret/mcp/vault#token", "injection": "header", "headerName": "Host" } | /data/attributes/headerName   |
      | { "reference": "vault://secret/mcp/vault#token", "injection": "header", "headerName": "Mcp-Name" } | /data/attributes/headerName |
      | { "reference": null, "injection": "authorization_bearer" }                                     | /data/attributes/injection    |

  Scenario: A server without a secret reference cannot be configured
    Given an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "jiraEtag"
    When "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "{jiraEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": {
        "reference": "vault://secret/mcp/jira#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 409
    And the response matches the documented schema
    And the response value "/errors/0/code" is "credentials_not_configurable"

  Scenario: A change based on an old version is refused
    Given "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": { "reference": null } } }
      """
    Then the response status is 412
    And the response matches the documented schema

  Scenario: A change without If-Match is refused
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": { "reference": null } } }
      """
    Then the response status is 428
    And the response matches the documented schema

  Scenario: A document that names another server is refused
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "srv_0000000000000000000000000z", "attributes": { "reference": null } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "validation_failed"

  Scenario: Someone who may only approve servers cannot configure their credential
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp_gateway.use"
    And "bob" holds the permission "mcp_gateway.approve_servers"
    When "bob" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": { "reference": null } } }
      """
    Then the response status is 404
    And the response matches the documented schema
