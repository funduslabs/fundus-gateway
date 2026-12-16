Feature: Store the secret of a server
  An installation without a vault stores a server's fixed credential, such as
  an API key, in the gateway (`stored_secret`). The secret is written once
  and never answered: the gateway encrypts it with the data key of the
  tenant, bound to the server and its URL, and the data keys with the master
  key of `keyManagement` (envelope encryption). The master key is a key file,
  also a mounted Kubernetes secret, or a key in the transit engine of OpenBao
  or HashiCorp Vault. Every upstream request decrypts the secret for that
  request only; it appears in no response, log, event, audit record or
  stored record in clear text.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"

  @operation:updateServerCredentials:200 @operation:getServerCredentials:200
  @event:mcp-gateway.server.credentials_changed
  Scenario: A server waiting for its credential is discovered with the stored secret, which is never answered
    Given an MCP server "vault" that wants a token and has the tools "read, write"
    And "alice" registered the MCP server "vault" with the credential mode "stored_secret" as "server"
    And "alice" calls GET "/v1/servers/{server}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "credentialsEtag"
    Then the response value "/data/attributes/mode" is "stored_secret"
    And the response value "/data/attributes/secretStored" is "false"
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": {
        "secret": "token-of-vault", "injection": "authorization_bearer" } } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/secretStored" is "true"
    And the response value "/data/attributes/reference" is "null"
    And the response value "/data/attributes/injection" is "authorization_bearer"
    And the last request of the MCP server "vault" carried the header "Authorization" with "Bearer token-of-vault"
    And the platform received the event "mcp_gateway.server_credentials_changed" with:
      """
      { "source": "fundus-mcp-gateway", "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" },
        "data": { "serverId": "{server}", "credentialKind": "shared" } }
      """
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "pending_approval"
    When "alice" calls GET "/v1/servers/{server}/credentials" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/secretStored" is "true"
    And the stored secret of the server "server" is encrypted and does not contain "token-of-vault"
    And the gateway's log does not contain "token-of-vault"
    And no response of the scenario contains "token-of-vault"
    And no event or message of the outbox contains "token-of-vault"

  Rule: A tool call sends the stored secret instead of the client's token

    Background:
      Given "bob" is a user of "acme"
      And "bob" holds the permission "mcp-gateway.use"
      And an MCP server "vault" with the tools "read"
      And "alice" registered the MCP server "vault" with the credential mode "stored_secret" as "vaultServer"
      And "alice" calls GET "/v1/servers/{vaultServer}/tools" on "mcp-gateway"
      And I remember the response value "/data/0/id" as "vaultRead"
      And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
        """
        { "data": { "type": "virtual-servers", "attributes": {
          "name": "Secrets desk", "slug": "secrets", "tools": [ { "toolId": "{vaultRead}" } ] } } }
        """
      And "alice" granted the permission "bobRead" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{vaultRead}" } } } } }
        """
      And the outbox of "acme" delivered everything
      And "alice" calls GET "/v1/servers/{vaultServer}/credentials" on "mcp-gateway"
      And I remember the response header "etag" as "vaultEtag"

    @operation:callMcp:200 @operation:updateServerCredentials:200
    Scenario: The upstream server receives the stored secret in a named header, and no record holds it
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "secret": "api-key-of-vault", "injection": "header", "headerName": "X-API-Key" } } }
        """
      And the response status is 200
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "vault" has the header "X-API-Key" "api-key-of-vault"
      And the last call to the MCP server "vault" has no header "Authorization"
      And the audit records of "acme" never hold "api-key-of-vault"
      And the gateway's log does not contain "api-key-of-vault"
      And no response of the scenario contains "api-key-of-vault"
      And no event or message of the outbox contains "api-key-of-vault"

    @operation:updateServer:200 @operation:updateServerCredentials:200
    Scenario: A new URL removes the stored secret, which was meant for the old target system
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "secret": "api-key-of-vault", "injection": "authorization_bearer" } } }
        """
      And an MCP server "vault2" with the tools "read"
      And "alice" calls GET "/v1/servers/{vaultServer}" on "mcp-gateway"
      And I remember the response header "etag" as "serverEtag"
      When "alice" calls PATCH "/v1/servers/{vaultServer}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
        """
        { "data": { "type": "servers", "id": "{vaultServer}", "attributes": { "url": "{vault2}" } } }
        """
      Then the response status is 200
      And the server "vaultServer" stores no secret
      When "alice" calls GET "/v1/servers/{vaultServer}/credentials" on "mcp-gateway"
      Then the response value "/data/attributes/secretStored" is "false"
      And the response value "/data/attributes/injection" is "null"

    @operation:updateServerCredentials:200
    Scenario: A stored secret is removed with secret null
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "secret": "api-key-of-vault", "injection": "authorization_bearer" } } }
        """
      And I remember the response header "etag" as "storedEtag"
      When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{storedEtag}" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": { "secret": null } } }
        """
      Then the response status is 200
      And the response value "/data/attributes/secretStored" is "false"
      And the server "vaultServer" stores no secret
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      Then the response value "/error/data/reason" is "credential_unavailable"
      And the MCP server "vault" received no call

    @operation:callMcp:200 @operation:updateServerCredentials:200
    Scenario: A stored secret copied to another server does not decrypt there
      Given an MCP server "other" with the tools "list"
      And "alice" registered the MCP server "other" with the credential mode "stored_secret" as "otherServer"
      And "alice" calls PATCH "/v1/servers/{otherServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{otherServer}", "attributes": {
          "secret": "api-key-of-other", "injection": "authorization_bearer" } } }
        """
      And the stored secret of the server "otherServer" was copied to the server "vaultServer"
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      Then the response value "/error/data/reason" is "credential_unavailable"
      And the response value "/error/message" matches "secret_decryption_failed"
      And the MCP server "vault" received no call

  @operation:updateServerCredentials:409
  Scenario Outline: A credential of another kind is not configurable
    Given an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "<mode>" as "jiraServer"
    When "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": <attributes> } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "credentials_not_configurable"
    And no response of the scenario contains "api-key-of-jira"
    And the gateway's log does not contain "api-key-of-jira"

    Examples:
      | mode             | attributes                                                                 |
      | secret_reference | { "secret": "api-key-of-jira", "injection": "authorization_bearer" }       |
      | none             | { "secret": "api-key-of-jira", "injection": "authorization_bearer" }       |
      | stored_secret    | { "reference": "vault://secret/mcp/jira#token", "injection": "authorization_bearer" } |

  @operation:updateServerCredentials:400
  Scenario: A secret no header can carry is refused without being repeated
    Given an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "stored_secret" as "jiraServer"
    When "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": {
        "secret": "api-key-of-jira\r\nX-Smuggled: 1", "injection": "authorization_bearer" } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response value "/errors/0/source/pointer" is "/data/attributes/secret"
    And the response does not contain "api-key-of-jira"
    And the gateway's log does not contain "api-key-of-jira"
    And the server "jiraServer" stores no secret

  @operation:updateServerCredentials:409
  Scenario: A gateway without key management stores no secret
    Given a gateway without key management
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "stored_secret" as "jiraServer"
    When "alice" calls PATCH "/v1/servers/{jiraServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{jiraServer}", "attributes": {
        "secret": "api-key-of-jira", "injection": "authorization_bearer" } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "secret_storage_unavailable"
    And the server "jiraServer" stores no secret

  Rule: Every tenant has a data key of its own, wrapped with the master key, which rotates without encrypting a secret again

    Background:
      Given "bob" is a user of "acme"
      And "bob" holds the permission "mcp-gateway.use"
      And an MCP server "vault" with the tools "read"
      And "alice" registered the MCP server "vault" with the credential mode "stored_secret" as "vaultServer"
      And "alice" calls GET "/v1/servers/{vaultServer}/tools" on "mcp-gateway"
      And I remember the response value "/data/0/id" as "vaultRead"
      And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
        """
        { "data": { "type": "virtual-servers", "attributes": {
          "name": "Secrets desk", "slug": "secrets", "tools": [ { "toolId": "{vaultRead}" } ] } } }
        """
      And "alice" granted the permission "bobRead" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{vaultRead}" } } } } }
        """
      And the outbox of "acme" delivered everything

    @operation:callMcp:200 @operation:updateServerCredentials:200
    Scenario: The secrets of two tenants use different data keys, and both stay readable after a master key rotation
      Given the organization "globex" holds a license of "mcp-gateway"
      And "carol" is a user of "globex"
      And "carol" holds the permission "mcp-gateway.use"
      And "carol" holds the permission "mcp-gateway.manage_servers"
      And "carol" holds the permission "mcp-gateway.approve_servers"
      And "carol" calls POST "/v1/gateway" on "mcp-gateway"
      And an MCP server "wiki" with the tools "read"
      And "carol" registered the MCP server "wiki" with the credential mode "stored_secret" as "wikiServer"
      And "carol" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
      And I remember the response value "/data/0/id" as "wikiRead"
      And "carol" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
        """
        { "data": { "type": "virtual-servers", "attributes": {
          "name": "Wiki desk", "slug": "wiki", "tools": [ { "toolId": "{wikiRead}" } ] } } }
        """
      And "carol" granted the permission "carolRead" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{carol}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiRead}" } } } } }
        """
      And the outbox of "globex" delivered everything
      And "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "secret": "api-key-of-acme", "injection": "authorization_bearer" } } }
        """
      And "carol" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": {
          "secret": "api-key-of-globex", "injection": "authorization_bearer" } } }
        """
      Then "acme" and "globex" have data keys of their own
      Given a gateway with the master keys "k1, k2" of which "k2" is active
      Then every data key of "acme" is wrapped with the master key "k2"
      And every data key of "globex" is wrapped with the master key "k2"
      Given a gateway with the master keys "k2" of which "k2" is active
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "vault" has the header "Authorization" "Bearer api-key-of-acme"
      When "carol" calls the MCP tool "wiki__read" at "/v1/mcp/wiki" on "mcp-gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "wiki" has the header "Authorization" "Bearer api-key-of-globex"

    @operation:callMcp:200 @operation:updateServerCredentials:200
    Scenario: A gateway with its master key in the transit engine of Vault stores and reads secrets
      Given a gateway with its master key in the transit engine of Vault
      And "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "secret": "api-key-of-vault", "injection": "authorization_bearer" } } }
        """
      And the response status is 200
      When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "vault" has the header "Authorization" "Bearer api-key-of-vault"
      And every data key of "acme" is wrapped by the transit engine
      And the gateway's log does not contain "api-key-of-vault"
