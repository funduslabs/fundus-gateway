Feature: Security reads the console's overview and follows each answer to its records
  The calls of the console's overview (`module-mcp-gateway`), through the
  platform proxy with the owner's console session, end to end against the
  real platform and gateway images of the bundle: each question card's
  answer counts the same records as the filtered view its link opens,
  because the link carries the answer's exact range and filter (ADR 0031).

  Background:
    Given the person reads the client setup of the virtual server "support" in the console
    And "Claude" signed the person in

  Scenario: A blocked call is counted under its tool and its virtual server, and both links list it
    When "Claude" calls the tool "jira__search", which nobody granted
    Then the overview's answer to "What was blocked?" counts the call under the tool of the server
    And the audit log filtered as the tool's link of "What was blocked?" lists as many blocked calls as the answer counts
    And the audit log filtered as the virtual server's link of "Which clients access which systems?" lists as many calls as the answer counts

  # Pending: switching observe mode needs `mcp_gateway/server#approve` on
  # the server in SpiceDB, and the real platform refuses the server's
  # wildcard relationships today (see accessControl.feature), so the switch
  # answers `404`. Run it with `E2E_PROFILE=pending e2e/run.sh`.
  @pending @observeMode
  Scenario: A call observe mode let through is counted as a would-be denial, and its link lists it
    Given the owner turned on observe mode for the server in the console
    When "Claude" calls the tool "jira__search" at the MCP URL
    Then the audit log filtered as the tool's link of "What would enforcement block?" lists as many observed calls as the answer counts

  Scenario: What waits and what is stopped match the lists the cards open
    Then the approvals the overview says wait for the owner are the pending ones of the approvals inbox
    And the kill switches and blocked servers the overview counts are those in effect in their lists
