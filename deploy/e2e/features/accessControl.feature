Feature: Security grants a team a tool, then stops a person with the kill switch
  The calls of the console's access and kill-switch screens
  (`module-mcp-gateway`), through the platform proxy with the owner's
  console session, end to end against the real platform and gateway images
  of the bundle: the owner grants a team the tools of the stub server
  "jira", an MCP client of a member calls a tool, the owner stops that
  person, and the next call is refused as stopped (ADR 0001 §5, §6;
  ADR 0023).

  # Pending: granting a tool needs the server's relationships in SpiceDB,
  # which the real platform refuses today. Approving a server writes
  # `mcp_gateway/server#approved@user:*` (and `service_account:*`, ADR 0009),
  # and the platform's relationship API (`subjectRefSchema` of
  # service-platform 0.2.1) refuses wildcard subjects with `400`, so the
  # outbox keeps retrying and the grant answers `404`, like the pending
  # scenario of clientSignIn.feature. Run it with
  # `E2E_PROFILE=pending e2e/run.sh`.
  @pending
  Scenario: A team's grant lets a member call the tool until the member is stopped
    Given the person reads the client setup of the virtual server "support" in the console
    And the owner created a team with themself as its member
    And "Claude" signed the person in
    When the owner grants the team the tools of the server "jira" in the console
    Then the console's check says the person may call the tool "jira__search"
    And "Claude" calls the tool "jira__search" at the MCP URL
    When the owner stops the person in the console with the reason "Leaked token."
    Then the console's check says the person is stopped from calling the tool "jira__search"
    And the MCP URL refuses the call of "jira__search" by "Claude" as stopped
