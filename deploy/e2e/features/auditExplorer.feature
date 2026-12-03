Feature: Security explains a blocked call, exports it and re-identifies the caller with four eyes
  The calls of the console's audit screens (`module-mcp-gateway`),
  through the platform proxy with console sessions, end to end against the
  real platform and gateway images of the bundle: an MCP client of the
  owner calls a tool nobody granted, the owner filters the audit log for
  denials and reads why the call was blocked, exports the denials as OCSF,
  and asks who is behind the call's pseudonym; a second person with a role
  that may read the audit log and re-identify approves, and only the owner
  sees the identity, once (ADR 0003 §3, ADR 0027, ADR 0030).

  Background:
    Given the person reads the client setup of the virtual server "support" in the console
    And "Claude" signed the person in

  Scenario: A denied call is explained, exported as OCSF and re-identified by two people
    When "Claude" calls the tool "jira__search", which nobody granted
    Then the audit log filtered for denials lists the call by its pseudonym with why it was blocked
    When the owner exports the denials as OCSF in the console
    Then the export holds the call as a denied API Activity event of OCSF 1.10.0
    Given the owner invited a second person with a role that may read the audit log and re-identify
    When the owner asks in the console who is behind the call's pseudonym
    Then the owner cannot approve their own request
    When the second person approves the request in the console with the comment "Proportionate for the incident."
    Then the second person cannot reveal the identity
    When the owner reveals the identity in the console
    Then the identity is the owner's, and a second reveal is refused
