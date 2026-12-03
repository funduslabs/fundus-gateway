Feature: Receive a platform event
  The platform delivers the events the gateway subscribes to as Standard
  Webhooks, straight to the service: the event as the body, signed with
  `platform.webhookSecret` (ADR 0032 §1). The signature is the only
  credential; a delivery without a valid one is refused before anything
  is read, a signed body that is not a platform event of its `webhook-id`
  is refused, and an event type the gateway does not handle is accepted
  and ignored.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "bob" is a user of "acme"

  Scenario: A signed event is accepted
    When the platform delivers "user.deleted" for "bob"
    Then the response status is 204
    And the gateway handled 1 delivery of "acme"

  Scenario: An event type the gateway does not handle is accepted and ignored
    When the platform delivers "team.created" for "bob"
    Then the response status is 204
    And the gateway handled 0 deliveries of "acme"

  Scenario: An unsigned delivery is refused
    When a delivery of "user.deleted" for "bob" without a signature is posted to the gateway
    Then the response status is 401
    And the response value "/errors/0/code" is "unauthenticated"
    And the gateway handled 0 deliveries of "acme"

  Scenario: A delivery whose webhook-id is not its event's id is refused
    When a delivery of "user.deleted" for "bob" under another webhook-id is posted to the gateway
    Then the response status is 400
    And the response value "/errors/0/code" is "bad_request"
    And the gateway handled 0 deliveries of "acme"

  Scenario: A delivery larger than 64 KiB is refused
    When a delivery of "user.deleted" for "bob" larger than 64 KiB is posted to the gateway
    Then the response status is 413

  Scenario: A delivery of another content type than JSON is refused
    When a delivery of "user.deleted" for "bob" as plain text is posted to the gateway
    Then the response status is 415

  Scenario: A signed body that is not JSON is refused
    When a delivery of "user.deleted" for "bob" with a body that is not JSON is posted to the gateway
    Then the response status is 400
    And the response value "/errors/0/code" is "bad_request"
    And the gateway handled 0 deliveries of "acme"
