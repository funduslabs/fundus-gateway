Feature: Store how far the caller got in the guided tour
  A person starts the tour with a focus, goes through its steps, makes a
  tool call of their own, leaves and continues. Every way on is an event
  without personal data, whose actor is the gateway.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"

  @smoke @operation:updateTour:200 @event:mcp-gateway.tour.started @event:mcp-gateway.tour.step_reached
  @event:mcp-gateway.tour.tool_called @event:mcp-gateway.tour.finished
  Scenario: A tour from the first step to the end
    Given "alice" is at the step "overview" of the tour "general"
    Then the response status is 200
    And the response has the header "etag"
    And the response value "/data/id" is "{alice}"
    And the response value "/data/attributes/status" is "running"
    And the response matches the documented schema
    And the platform received the event "mcp-gateway.tour.started" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system" }, "audience": [],
        "data": { "focus": "general", "step": "overview", "call": "none", "isContinued": false } }
      """
    When "alice" is at the step "approvals" of the tour "general"
    Then the platform received the event "mcp-gateway.tour.step_reached" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system" }, "data": { "focus": "general", "step": "approvals", "call": "none" } }
      """
    When "alice" is at the step "call" of the tour "general"
    And "alice" made the call "browser" at the step "call" of the tour "general"
    Then the platform received the event "mcp-gateway.tour.tool_called" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system" }, "data": { "focus": "general", "step": "call", "call": "browser" } }
      """
    When "alice" "finished" the tour "general" at the step "proof" with the call "browser"
    Then the platform received the event "mcp-gateway.tour.finished" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system" }, "data": { "focus": "general", "step": "proof", "call": "browser" } }
      """
    And the outbox holds 1 event "mcp-gateway.tour.started" of "acme"
    And the outbox holds 1 event "mcp-gateway.tour.tool_called" of "acme"
    And no tour event of "acme" holds "{alice}"

  @operation:updateTour:200 @event:mcp-gateway.tour.left
  Scenario: Leaving, continuing at the same step, going back and starting again
    Given "alice" is at the step "blocked" of the tour "security"
    When "alice" "left" the tour "security" at the step "blocked" with the call "none"
    Then the platform received the event "mcp-gateway.tour.left" with:
      """
      { "data": { "focus": "security", "step": "blocked", "call": "none" } }
      """
    When "alice" is at the step "blocked" of the tour "security"
    Then the platform received the event "mcp-gateway.tour.started" with:
      """
      { "data": { "focus": "security", "step": "blocked", "isContinued": true } }
      """
    When "alice" is at the step "approvals" of the tour "security"
    Then the outbox holds 0 events "mcp-gateway.tour.step_reached" of "acme"
    When "alice" "left" the tour "security" at the step "approvals" with the call "none"
    And "alice" is at the step "pseudonyms" of the tour "compliance"
    Then the platform received the event "mcp-gateway.tour.started" with:
      """
      { "data": { "focus": "compliance", "step": "pseudonyms", "isContinued": false } }
      """
    And the outbox holds 3 events "mcp-gateway.tour.started" of "acme"

  @operation:updateTour:412 @operation:updateTour:428
  Scenario: Two windows do not overwrite each other
    Given "alice" is at the step "overview" of the tour "general"
    When "alice" calls PATCH "/v1/me/tour" on "mcp-gateway" with the header "If-Match" "\"another\"" and:
      """
      { "data": { "type": "tours", "id": "{alice}",
        "attributes": { "status": "running", "focus": "general", "step": "stopped", "call": "none" } } }
      """
    Then the response status is 412
    And the response matches the documented schema
    When "alice" calls PATCH "/v1/me/tour" on "mcp-gateway" with:
      """
      { "data": { "type": "tours", "id": "{alice}",
        "attributes": { "status": "running", "focus": "general", "step": "stopped", "call": "none" } } }
      """
    Then the response status is 428
    And the response matches the documented schema
    When "alice" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response value "/data/attributes/step" is "overview"

  @operation:updateTour:400
  Scenario Outline: What the tour does not have is refused: <case>
    Given "alice" calls GET "/v1/me/tour" on "mcp-gateway"
    And I remember the response header "etag" as "tourEtag"
    When "alice" calls PATCH "/v1/me/tour" on "mcp-gateway" with the header "If-Match" "{tourEtag}" and:
      """
      { "data": { "type": "tours", "id": "{alice}",
        "attributes": { "status": "<status>", "focus": "<focus>", "step": "<step>", "call": "<call>" } } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/data/attributes/<at>"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.tour.started" of "acme"

    Examples:
      | case                    | status      | focus      | step     | call | at     |
      | a step of another focus | running     | compliance | bundles  | none | step   |
      | an unknown focus        | running     | sales      | overview | none | focus  |
      | an unknown call         | running     | general    | overview | many | call   |
      | a tour never started    | not_started | general    | overview | none | status |

  @operation:updateTour:422
  Scenario: Nobody stores another person's tour
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls GET "/v1/me/tour" on "mcp-gateway"
    And I remember the response header "etag" as "tourEtag"
    When "alice" calls PATCH "/v1/me/tour" on "mcp-gateway" with the header "If-Match" "{tourEtag}" and:
      """
      { "data": { "type": "tours", "id": "{bob}",
        "attributes": { "status": "running", "focus": "general", "step": "overview", "call": "none" } } }
      """
    Then the response status is 422
    And the response matches the documented schema
    When "bob" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "not_started"

  @operation:updateTour:400
  Scenario: A body that is no document is refused
    When "alice" calls PATCH "/v1/me/tour" on "mcp-gateway" with the header "If-Match" "\"any\"" and:
      """
      { "data":
      """
    Then the response status is 400
    And the response matches the documented schema

  @operation:updateTour:403
  Scenario: A service account takes no tour
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "mcp-gateway.use"
    When "robot" calls PATCH "/v1/me/tour" on "mcp-gateway" with the header "If-Match" "\"any\"" and:
      """
      { "data": { "type": "tours", "id": "{robot}",
        "attributes": { "status": "running", "focus": "general", "step": "overview", "call": "none" } } }
      """
    Then the response status is 403
    And the response matches the documented schema

  @operation:updateTour:401
  Scenario: Without a product JWT the gateway answers 401
    When I call PATCH "/v1/me/tour" on the gateway
    Then the response status is 401
    And the response matches the documented schema

  @operation:receivePlatformEvent:204 @event:platform.user.deleted
  Scenario: How far a person got goes with the person
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" is at the step "stopped" of the tour "general"
    And "bob" is at the step "denied" of the tour "compliance"
    When the platform delivers "platform.user.deleted" for "bob"
    Then the response status is 204
    And the gateway holds 1 tour of "acme"
    When "alice" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response value "/data/attributes/step" is "stopped"
    # A request that was let in just before the deletion writes nothing about the person again.
    When "bob" calls PATCH "/v1/me/tour" on "mcp-gateway" with the header "If-Match" "\"any\"" and:
      """
      { "data": { "type": "tours", "id": "{bob}",
        "attributes": { "status": "running", "focus": "general", "step": "overview", "call": "none" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    And the gateway holds 1 tour of "acme"
