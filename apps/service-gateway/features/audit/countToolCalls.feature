Feature: Count the tool calls of a day
  A service of the installation asks how many tool calls the users it names
  made on a finished day (UTC): the successful, failed and blocked ones,
  nothing else. A day that would describe the work of one person has no
  totals, and the answer does not say why. Each day is answered for one list
  of users only, so nobody learns the calls of a person from two lists that
  differ by them.

  Background:
    Given the product "gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "gateway.use"
    And "alice" holds the permission "gateway.manage_servers"
    And "alice" holds the permission "gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "ann, ben, cleo, dan, eve, finn" are users of "acme" known to its audit log
    And "counter" is a service of the installation that "acme" has enabled
    And I remember the day 2 days ago as "day"

  @smoke @operation:countToolCalls:201
  Scenario: The calls of the named users by result
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 3     |
      | ben    | failed    | 1     |
      | ben    | timed_out | 1     |
      | cleo   | denied    | 2     |
      | dan    | cancelled | 1     |
      | dan    | abandoned | 1     |
      | eve    | unknown   | 1     |
      | eve    | succeeded | 1     |
      | finn   | succeeded | 7     |
      | ann    | in_flight | 4     |
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/type" is "tool-call-totals"
    And the response value "/data/attributes/date" is "{day}"
    And the response value "/data/attributes/totals/successful" is "4"
    And the response value "/data/attributes/totals/failed" is "5"
    And the response value "/data/attributes/totals/blocked" is "2"

  @platform @operation:countToolCalls:201
  Scenario: The real platform admits a service of the installation
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | eve    | succeeded | 1     |
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 201
    And the response value "/data/attributes/totals/successful" is "5"

  @operation:countToolCalls:201
  Scenario: A day without calls has no totals
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/totals" is "null"

  @operation:countToolCalls:201
  Scenario: Without a named user there are no totals
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
    When "counter" counts the tool calls of "" on "{day}"
    Then the response status is 201
    And the response value "/data/attributes/totals" is "null"

  @operation:countToolCalls:201
  Scenario Outline: The five people are counted among the named users who made calls, not among all users: <case>
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | <last> | succeeded | 1     |
      | finn   | succeeded | 1     |
    When "counter" counts the tool calls of "<people>" on "{day}"
    Then the response status is 201
    And the response value "<pointer>" is "<value>"

    Examples:
      | case                  | last | people                         | pointer                              | value |
      | six named, six called | eve  | ann, ben, cleo, dan, eve, finn | /data/attributes/totals/successful | 6     |
      | five of six named     | eve  | ann, ben, cleo, dan, eve       | /data/attributes/totals/successful | 5     |
      | four of six named     | eve  | ann, ben, cleo, dan            | /data/attributes/totals            | null  |
      | one named made none   | finn | ann, ben, cleo, dan, eve       | /data/attributes/totals            | null  |

  @operation:countToolCalls:201
  Scenario Outline: A day has no totals when more than 80 percent of the calls are of one person: <calls> of theirs
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls   |
      | ann    | succeeded | <calls> |
      | ben    | succeeded | 1       |
      | cleo   | succeeded | 1       |
      | dan    | denied    | 1       |
      | eve    | failed    | 1       |
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 201
    And the response value "<pointer>" is "<value>"

    Examples:
      | calls | pointer                              | value |
      | 16    | /data/attributes/totals/successful | 18    |
      | 17    | /data/attributes/totals            | null  |

  @operation:countToolCalls:201
  Scenario: The same users get the same answer again, any others get none
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | eve    | succeeded | 1     |
      | finn   | succeeded | 1     |
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response value "/data/attributes/totals/successful" is "5"
    And I remember the response value "/data/id" as "answer"
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
    When "counter" counts the tool calls of "eve, dan, cleo, ben, ann, ann" on "{day}"
    Then the response status is 201
    And the response value "/data/id" is "{answer}"
    And the response value "/data/attributes/totals/successful" is "5"
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve, finn" on "{day}"
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/totals" is "null"
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response value "/data/attributes/totals/successful" is "5"

  @operation:countToolCalls:201
  Scenario: After a day without totals no other list gets any for it
    Given these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | eve    | succeeded | 1     |
    When "counter" counts the tool calls of "ann, ben, cleo, dan" on "{day}"
    Then the response value "/data/attributes/totals" is "null"
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 201
    And the response value "/data/attributes/totals" is "null"

  @operation:countToolCalls:201
  Scenario: Only the calls of the day count
    Given I remember the day 3 days ago as "dayBefore"
    And these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | eve    | succeeded | 1     |
    And these tool calls in "acme" on "{dayBefore}":
      | caller | outcome   | calls |
      | ann    | succeeded | 2     |
      | ben    | succeeded | 2     |
      | cleo   | succeeded | 2     |
      | dan    | succeeded | 2     |
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response value "/data/attributes/totals/successful" is "5"
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{dayBefore}"
    Then the response value "/data/attributes/totals" is "null"

  @operation:countToolCalls:201
  Scenario: Calls of a service account count neither as calls nor towards the five
    Given "robot" is a service account of "acme"
    And these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | robot  | succeeded | 1     |
    When "counter" counts the tool calls of "ann, ben, cleo, dan, robot" on "{day}"
    Then the response status is 201
    And the response value "/data/attributes/totals" is "null"

  @operation:countToolCalls:201
  Scenario: Naming a user who never called leaves no pseudonym of them behind
    Given "gus" is a user of "acme"
    And these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | eve    | succeeded | 1     |
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve, gus" on "{day}"
    Then the response status is 201
    And the response value "/data/attributes/totals/successful" is "5"
    And 6 users of "acme" have a pseudonym

  @operation:countToolCalls:201
  Scenario: Each organization has its own calls and its own answer for a day
    Given the product "gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "gateway.use"
    And "gina" holds the permission "gateway.manage_servers"
    And "gina" calls POST "/v1/gateway" on "gateway"
    And "globexCounter" is a service of the installation that "globex" has enabled
    And these tool calls in "acme" on "{day}":
      | caller | outcome   | calls |
      | ann    | succeeded | 1     |
      | ben    | succeeded | 1     |
      | cleo   | succeeded | 1     |
      | dan    | succeeded | 1     |
      | eve    | succeeded | 1     |
    When "globexCounter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 201
    And the response value "/data/attributes/totals" is "null"
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 201
    And the response value "/data/attributes/totals/successful" is "5"

  @operation:countToolCalls:400
  Scenario Outline: Only the last seven finished days can be counted: <days> days ago
    Given I remember the day <days> days ago as "asked"
    When "counter" counts the tool calls of "ann, ben, cleo, dan, eve" on "{asked}"
    Then the response status is 400
    And the response matches the documented schema
    And the response value "/errors/0/source/pointer" is "/data/attributes/date"

    Examples:
      | days |
      | 0    |
      | 9    |

  @operation:countToolCalls:400
  Scenario Outline: A malformed request is refused: <pointer>
    When "counter" calls POST "/v1/gateways/{acme}/count-tool-calls" on "gateway" with:
      """
      { "data": { "type": "tool-call-totals", "attributes": { "date": "<date>", "userIds": ["<userId>"] } } }
      """
    Then the response status is 400
    And the response matches the documented schema

    Examples:
      | pointer                      | date       | userId |
      | /data/attributes/date      | 2026-02-30 | {ann}  |
      | /data/attributes/userIds/0 | {day}      | ann    |

  @operation:countToolCalls:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/gateways/{acme}/count-tool-calls" on the gateway
    Then the response status is 401
    And the response matches the documented schema

  @operation:countToolCalls:403
  Scenario: No person may count, whatever they hold
    Given "alice" holds the permission "gateway.read_audit"
    And "alice" holds the permission "gateway.reidentify_audit"
    And "alice" holds the permission "gateway.manage_settings"
    And "alice" holds the permission "gateway.use_kill_switch"
    When "alice" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "permission_missing"

  @operation:countToolCalls:403
  Scenario: A service account of the organization may not count
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "gateway.use"
    And "robot" holds the permission "gateway.read_audit"
    When "robot" counts the tool calls of "ann, ben, cleo, dan, eve" on "{day}"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"

  @operation:countToolCalls:404
  Scenario: The gateway of another organization is not found, even by a service that may count there
    Given the product "gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "gateway.use"
    And "gina" holds the permission "gateway.manage_servers"
    And "gina" calls POST "/v1/gateway" on "gateway"
    And the relationship "tenant:{globex}#service@service_account:{counter}" exists
    And the relationship "tenant:{globex}#member@service_account:{counter}" exists
    When "counter" calls POST "/v1/gateways/{globex}/count-tool-calls" on "gateway" with:
      """
      { "data": { "type": "tool-call-totals", "attributes": { "date": "{day}", "userIds": ["{ann}"] } } }
      """
    Then the resource of the other organization is not found
    And the response matches the documented schema
    And the response value "/errors/0/code" is "not_found"
    And I remember the response value "/errors/0/detail" as "detail"
    When "counter" calls POST "/v1/gateways/0193a000-0000-7008-8000-000000abc001/count-tool-calls" on "gateway" with:
      """
      { "data": { "type": "tool-call-totals", "attributes": { "date": "{day}", "userIds": ["{ann}"] } } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response value "/errors/0/detail" is "{detail}"
    When "alice" calls POST "/v1/gateways/{globex}/count-tool-calls" on "gateway" with:
      """
      { "data": { "type": "tool-call-totals", "attributes": { "date": "{day}", "userIds": ["{ann}"] } } }
      """
    Then the resource of the other organization is not found
