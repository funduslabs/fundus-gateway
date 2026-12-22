Feature: The master key of the data keys
  The gateway encrypts what it keeps itself, the tokens of people's
  connections and the pseudonym keys, with a data key per tenant, and the
  data keys with the master key of `keyManagement`: a key file, which can be
  rotated, or a key in the transit engine of OpenBao or HashiCorp Vault,
  which then wraps and unwraps the data keys. Every audited tool call needs
  the pseudonym key of its tenant, so it shows whether the data key can be
  read.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" created the virtual server "wiki" with every tool of "{wikiServer}"
    And "alice" granted the permission "aliceWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """
    And the outbox of "acme" delivered everything

  @operation:callMcp:200
  Scenario: Two tenants use different data keys, and both stay readable after a master key rotation
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "carol" is a user of "globex"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.manage_servers"
    And "carol" holds the permission "mcp-gateway.approve_servers"
    And "carol" calls POST "/v1/gateway" on "mcp-gateway"
    And "carol" registered the MCP server "wiki" as "globexServer"
    And "carol" created the virtual server "wiki" with every tool of "{globexServer}"
    And "carol" granted the permission "carolWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{carol}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{globexServer}" } } } } }
      """
    And the outbox of "globex" delivered everything
    And "alice" calls the MCP tool "wiki__read" at "/v1/mcp/wiki" on "mcp-gateway" with the arguments '{}'
    And "carol" calls the MCP tool "wiki__read" at "/v1/mcp/wiki" on "mcp-gateway" with the arguments '{}'
    Then "acme" and "globex" have data keys of their own
    Given a gateway with the master keys "k1, k2" of which "k2" is active
    Then every data key of "acme" is wrapped with the master key "k2"
    And every data key of "globex" is wrapped with the master key "k2"
    Given a gateway with the master keys "k2" of which "k2" is active
    When "alice" calls the MCP tool "wiki__read" at "/v1/mcp/wiki" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"
    When "carol" calls the MCP tool "wiki__read" at "/v1/mcp/wiki" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"

  @operation:callMcp:200
  Scenario: A gateway with its master key in the transit engine of Vault wraps the data keys there
    Given a gateway with its master key in the transit engine of Vault
    When "alice" calls the MCP tool "wiki__read" at "/v1/mcp/wiki" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"
    And every data key of "acme" is wrapped by the transit engine
