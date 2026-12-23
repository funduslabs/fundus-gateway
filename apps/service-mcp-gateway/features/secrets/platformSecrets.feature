@platform
Feature: Server credentials are secrets of the platform
  A server's credential is a secret of the platform, `secret://<folder>/<NAME>`.
  The gateway stores the reference alone. It binds the secret to the server
  for the person who configures it, who needs the right `use` on it, and
  resolves it as itself for upstream requests. Resolved values stay in the
  memory of each replica for a short time, and the platform's events drop
  them there. The platform shows the server under "Used by" and refuses to
  delete a secret a server uses.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "acme" has the platform secret "secret://mcp/VAULT_TOKEN" with the value "token-of-vault"
    And "alice" has the right "use" on the secret folder "/mcp" of "acme"
    And an MCP server "vault" with the tools "read"
    And "alice" registered the MCP server "vault" with the credential mode "secret_reference" as "vaultServer"

  Rule: A binding follows the server

    Background:
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/VAULT_TOKEN", "injection": "authorization_bearer" } } }
        """
      And the response status is 200

    @smoke @operation:updateServerCredentials:200
    Scenario: The platform shows which server uses a secret and keeps it from being deleted
      Then the platform secret "secret://mcp/VAULT_TOKEN" of "acme" is used by the server "vaultServer" alone
      And the platform refuses to delete the secret "secret://mcp/VAULT_TOKEN" of "acme", which the server "vaultServer" uses

    @operation:updateServerCredentials:200
    Scenario: Another secret replaces the binding, and none ends it
      Given "acme" has the platform secret "secret://mcp/NEXT_TOKEN" with the value "token-of-next"
      When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/NEXT_TOKEN", "injection": "authorization_bearer" } } }
        """
      Then the response status is 200
      And the platform secret "secret://mcp/VAULT_TOKEN" of "acme" is used by nothing
      And the platform secret "secret://mcp/NEXT_TOKEN" of "acme" is used by the server "vaultServer" alone
      When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": { "reference": null } } }
        """
      Then the response status is 200
      And the platform secret "secret://mcp/NEXT_TOKEN" of "acme" is used by nothing

    @operation:updateServerCredentials:422
    Scenario: A change that is refused leaves the binding it had
      Given "acme" has the platform secret "secret://mcp/BROKEN_TOKEN" with the value "two\nlines"
      When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/BROKEN_TOKEN", "injection": "authorization_bearer" } } }
        """
      Then the response status is 422
      And the response value "/errors/0/code" is "credential_unavailable"
      And the platform secret "secret://mcp/BROKEN_TOKEN" of "acme" is used by nothing
      And the platform secret "secret://mcp/VAULT_TOKEN" of "acme" is used by the server "vaultServer" alone

    @operation:updateServer:200
    Scenario: A new URL ends the binding, since the credential was meant for the old target system
      Given an MCP server "vault2" with the tools "read"
      When "alice" calls PATCH "/v1/servers/{vaultServer}" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "servers", "id": "{vaultServer}", "attributes": { "url": "{vault2}" } } }
        """
      Then the response status is 200
      And the platform secret "secret://mcp/VAULT_TOKEN" of "acme" is used by nothing

    @operation:deleteServer:204
    Scenario: Removing the server ends the binding
      When "alice" calls DELETE "/v1/servers/{vaultServer}" on "mcp-gateway" with the header "If-Match" "*"
      Then the response status is 204
      And the platform secret "secret://mcp/VAULT_TOKEN" of "acme" is used by nothing

    @operation:updateServerCredentials:200
    Scenario: Saving the same secret again restores a binding that was ended at the platform
      Given the bindings of the platform secret "secret://mcp/VAULT_TOKEN" of "acme" are ended at the platform
      When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/VAULT_TOKEN", "injection": "authorization_bearer" } } }
        """
      Then the response status is 200
      And the platform secret "secret://mcp/VAULT_TOKEN" of "acme" is used by the server "vaultServer" alone

  Rule: Only who may use a secret gives it to a server

    Background:
      Given "acme" has the platform secret "secret://payments/API_KEY" with the value "key-of-payments"

    @operation:updateServerCredentials:403
    Scenario: A secret the caller may see but not use is refused
      Given "alice" has the right "list" on the secret folder "/payments" of "acme"
      When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://payments/API_KEY", "injection": "authorization_bearer" } } }
        """
      Then the response status is 403
      And the response matches the documented schema
      And the response value "/errors/0/code" is "permission_missing"
      And the response value "/errors/0/source/pointer" is "/data/attributes/reference"
      And the platform secret "secret://payments/API_KEY" of "acme" is used by nothing

    Scenario Outline: A secret the caller may not see and one that does not exist look the same
      When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "<reference>", "injection": "authorization_bearer" } } }
        """
      Then the response status is 422
      And the response matches the documented schema
      And the response value "/errors/0/code" is "credential_unavailable"
      And the response value "/errors/0/detail" matches "secret_not_found"
      And the response value "/errors/0/source/pointer" is "/data/attributes/reference"

      @operation:updateServerCredentials:422
      Examples:
        | reference                   |
        | secret://payments/API_KEY   |
        | secret://payments/NO_SUCH   |

    @operation:updateServerCredentials:200
    Scenario: A service account that may use the secret gives it to a server
      Given "robot" is a service account of "acme"
      And "robot" holds the permission "mcp-gateway.use"
      And "robot" holds the permission "mcp-gateway.manage_servers"
      And "robot" has the right "use" on the secret folder "/payments" of "acme"
      When "robot" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://payments/API_KEY", "injection": "authorization_bearer" } } }
        """
      Then the response status is 200
      And the platform secret "secret://payments/API_KEY" of "acme" is used by the server "vaultServer" alone

  Rule: Every upstream request carries the current value

    Background:
      Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
        """
        { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
          "reference": "secret://mcp/VAULT_TOKEN", "injection": "authorization_bearer" } } }
        """
      And the response status is 200
      And "alice" calls GET "/v1/approvals?filter[subject]={vaultServer}" on "mcp-gateway"
      And I remember the response value "/data/0/id" as "approval"
      And "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
      And "alice" created the virtual server "secrets" with every tool of "{vaultServer}"
      And "alice" calls GET "/v1/servers/{vaultServer}/tools" on "mcp-gateway"
      And I remember the response value "/data/0/id" as "vaultRead"
      And "alice" granted the permission "aliceRead" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{vaultRead}" } } } } }
        """
      And the outbox of "acme" delivered everything

    @operation:callMcp:200
    Scenario: The upstream server receives the value, which nothing else holds
      When "alice" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      Then the response status is 200
      And the event stream's last message has the value "complete" at "/result/resultType"
      And the last call to the MCP server "vault" has the header "Authorization" "Bearer token-of-vault"
      And the last call to the MCP server "vault" has no header "Cookie"
      And the audit records of "acme" never hold "token-of-vault"
      And the gateway's log does not contain "token-of-vault"
      And no response of the scenario contains "token-of-vault"
      And no event or message of the outbox contains "token-of-vault"

    @operation:callMcp:200 @operation:receivePlatformEvent:204
    Scenario: A secret that is no longer bound to the server refuses the call with the next step
      Given "alice" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      And the event stream's last message has the value "complete" at "/result/resultType"
      When the bindings of the platform secret "secret://mcp/VAULT_TOKEN" of "acme" are ended at the platform
      And the replicas of the gateway were told the event "platform.secret_binding.deleted" of "acme"
      And "alice" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
      Then the response status is 200
      And the response value "/error/code" is "-31004"
      And the response value "/error/data/reason" is "credential_unavailable"
      And the response value "/error/message" matches "secret_not_bound"
      And the response value "/error/message" matches "choose it again"

    @operation:receivePlatformEvent:204
    Scenario: Every replica uses a replaced value at once, not only the one that received the event
      Given a second replica of the gateway runs beside it
      And the definition checks of the MCP server "vault" run 8 more times
      When the platform secret "secret://mcp/VAULT_TOKEN" of "acme" gets the value "token-of-tomorrow"
      Then every definition check of the MCP server "vault" sends "Bearer token-of-tomorrow" within 10 seconds and for 8 seconds more
