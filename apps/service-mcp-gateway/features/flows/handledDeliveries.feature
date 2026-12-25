Feature: The gateway forgets the platform events it handled after 30 days
  The gateway remembers every platform event it handled, so one that arrives
  again has no second effect. A sweeper forgets them after 30 days, for every
  tenant: a deleted one gets no further event that could do it. With the
  event that deleted a tenant go the messages the tenant still has in the
  outbox, which nobody can receive. Those of other tenants stay, so that
  somebody can find out why they were given up.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And the product "mcp-gateway" is enabled for the organization "globex"

  Scenario Outline: Only events older than 30 days are forgotten, and only a deleted tenant loses its messages (<case>)
    Given the outbox of "acme" holds a message that was given up
    And the outbox of "globex" holds a message that was given up
    And the gateway handled "platform.user.deleted" of "globex" 29 days and 23 hours ago
    When the gateway handled "<event>" of "acme" <age> ago
    Then the gateway comes to hold <deliveries> deliveries and <messages> messages of "acme"
    And the gateway comes to hold 1 delivery and 1 message of "globex"

    Examples:
      | case                     | event                      | age                  | deliveries | messages |
      | a tenant deleted before  | platform.tenant.purge_due  | 30 days and 1 hour   | 0          | 0        |
      | a tenant deleted lately  | platform.tenant.purge_due  | 29 days and 23 hours | 1          | 1        |
      | the gateway's data only  | platform.product.purge_due | 30 days and 1 hour   | 0          | 1        |
      | a tenant that lives on   | platform.user.deleted      | 30 days and 1 hour   | 0          | 1        |

  Scenario: The database lets the sweeper delete no younger event, whatever it asks for
    Given the gateway handled "platform.tenant.purge_due" of "acme" 29 days and 23 hours ago
    When a transaction of the sweeper deletes every handled event of "acme"
    Then the gateway comes to hold 1 delivery and 0 messages of "acme"
