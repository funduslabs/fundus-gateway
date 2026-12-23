Feature: Receive a platform event
  The platform delivers the events the gateway subscribes to as Standard
  Webhooks, straight to the service: the event as the body, signed with
  `platform.webhookSecret`. The signature is the only
  credential; a delivery without a valid one is refused before anything
  is read, a signed body that is not a platform event of its `webhook-id`
  is refused, and an event type the gateway does not handle is accepted
  and ignored.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "bob" is a user of "acme"

  @smoke @operation:receivePlatformEvent:204 @event:platform.user.deleted
  Scenario: A signed event is accepted
    When the platform delivers "platform.user.deleted" for "bob"
    Then the response status is 204
    And the gateway handled 1 delivery of "acme"

  @operation:receivePlatformEvent:204 @event:platform.team.created
  Scenario: An event type the gateway does not handle is accepted and ignored
    When the platform delivers "platform.team.created" for "bob"
    Then the response status is 204
    And the gateway handled 0 deliveries of "acme"

  @operation:receivePlatformEvent:401
  Scenario: An unsigned delivery is refused
    When a delivery of "platform.user.deleted" for "bob" without a signature is posted to the gateway
    Then the response status is 401
    And the response value "/errors/0/code" is "unauthenticated"
    And the gateway handled 0 deliveries of "acme"

  @operation:receivePlatformEvent:400
  Scenario: A delivery whose webhook-id is not its event's id is refused
    When a delivery of "platform.user.deleted" for "bob" under another webhook-id is posted to the gateway
    Then the response status is 400
    And the response value "/errors/0/code" is "bad_request"
    And the gateway handled 0 deliveries of "acme"

  @operation:receivePlatformEvent:413
  Scenario: A delivery larger than 64 KiB is refused
    When a delivery of "platform.user.deleted" for "bob" larger than 64 KiB is posted to the gateway
    Then the response status is 413

  @operation:receivePlatformEvent:415
  Scenario: A delivery of another content type than JSON is refused
    When a delivery of "platform.user.deleted" for "bob" as plain text is posted to the gateway
    Then the response status is 415

  @operation:receivePlatformEvent:400
  Scenario: A signed body that is not JSON is refused
    When a delivery of "platform.user.deleted" for "bob" with a body that is not JSON is posted to the gateway
    Then the response status is 400
    And the response value "/errors/0/code" is "bad_request"
    And the gateway handled 0 deliveries of "acme"

  @operation:receivePlatformEvent:503 @event:platform.secret.updated
  Scenario: An event about secrets that cannot be passed on to the other replicas is delivered again
    Given a second gateway that cannot reach the valkey
    When the platform delivers "platform.secret.updated" of "acme" with the data:
      """
      { "reference": "secret://mcp/JIRA_TOKEN" }
      """
    Then the response status is 503
    And the response value "/errors/0/code" is "unavailable"
    And the response matches the documented schema
