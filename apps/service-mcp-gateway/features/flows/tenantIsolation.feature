Feature: Tenants stay apart in the gateway's data
  Every row carries its tenant, keys start with it and row-level security
  admits only the tenant of the transaction, which comes from the product
  JWT alone (ADR G-0011 §7.4). One tenant's gateway neither blocks nor
  reveals another's.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"
    And the organization "globex" holds a license of "mcp-gateway"
    And "erin" is a user of "globex"
    And "erin" holds the permission "mcp_gateway.use"
    And "erin" holds the permission "mcp_gateway.manage_servers"

  Scenario: Two tenants each provision their own gateway
    When "alice" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 201
    And the response value "/data/id" is "{acme}"
    When "erin" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 201
    And the response value "/data/id" is "{globex}"
    And SpiceDB has the relationship "mcp_gateway/gateway:{globex}#tenant@tenant:{globex}"
    And the outbox holds 1 event "mcp_gateway.gateway_provisioned" of "globex"
    And the outbox holds 1 event "mcp_gateway.gateway_provisioned" of "acme"
