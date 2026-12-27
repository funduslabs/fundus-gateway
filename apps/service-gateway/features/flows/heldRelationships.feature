@platform
Feature: A server is approved although the gateway's first relationship was refused
  The platform enables the gateway for an organization and may still refuse
  the relationship of the provisioned gateway, as on a new installation
  whose platform has not read the gateway's manifest yet. Relationship
  changes of an organization reach SpiceDB in their order, so the later ones
  wait for it. The next change does not wait for the pause between two
  attempts: it delivers the older one first and then itself.

  Background:
    Given the product "gateway" is not enabled for the organization "acme"
    And the product "gateway" is not enabled for the organization "globex"
    And "alice" is a user of "acme"
    And "bob" is a user of "acme"
    And an MCP server "jira" with the tools "search, create_issue"
    # The platform refuses to give an object to one organization that belongs to another.
    And the relationship "gateway/gateway:{acme}#tenant@tenant:{globex}" exists
    And the product is enabled again for the organization "acme"
    And "alice" holds the permission "gateway.use"
    And "alice" holds the permission "gateway.manage_servers"
    And "bob" holds the permission "gateway.use"
    And "bob" holds the permission "gateway.approve_servers"
    And the platform refused the oldest relationship change of "acme" 6 times

  @operation:createServer:201 @operation:approveApproval:200 @event:platform.product.enabled
  Scenario: Once the cause is gone, a server is registered and approved at once
    Given SpiceDB lost the relationship "gateway/gateway:{acme}#tenant@tenant:{globex}"
    When "alice" registered the MCP server "jira" as "server"
    Then SpiceDB has the relationship "gateway/gateway:{acme}#tenant@tenant:{acme}"
    And SpiceDB has the relationship "gateway/server:{server}#tenant@tenant:{acme}"
    When "bob" calls GET "/v1/approvals?filter[subject]={server}" on "gateway"
    Then I remember the response value "/data/0/id" as "approval"
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "gateway"
    Then the response status is 200
    And the response value "/data/attributes/status" is "approved"
    And SpiceDB has the relationship "gateway/server:{server}#approved@gateway/gateway:{acme}"

  @operation:createServer:201 @operation:approveApproval:404
  Scenario: While the platform still refuses it, the server waits and no change is lost
    When "alice" registered the MCP server "jira" as "server"
    Then the oldest relationship change of "acme" still waits after 6 attempts
    And SpiceDB has no relationship "gateway/server:{server}#tenant@tenant:{acme}"
    When "alice" calls GET "/v1/approvals?filter[subject]={server}" on "gateway"
    Then I remember the response value "/data/0/id" as "approval"
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "gateway"
    Then the response status is 404
    Given SpiceDB lost the relationship "gateway/gateway:{acme}#tenant@tenant:{globex}"
    Then the outbox of "acme" delivered everything
    And SpiceDB has no relationship "gateway/server:{server}#approved@gateway/gateway:{acme}"
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "gateway"
    Then the response status is 200
