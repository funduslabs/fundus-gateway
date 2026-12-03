Feature: The platform team registers a server from a template and re-approves a changed definition from its diff
  The calls of the console's servers and approvals screens
  (`module-mcp-gateway`), through the platform proxy with the owner's
  console session, end to end against the real platform and gateway images
  of the bundle. The template "stub-desk" points at the second stub MCP
  server of the bundle. The owner holds `mcp_gateway.approve_servers`, so
  their registration is approved by its requester (ADR 0009 §2) and the
  approval request records that decision. The suite then changes the
  stub's tool as a vendor would; the gateway's definition check, every two
  seconds in this bundle, withholds the tool and opens a re-approval with
  the diff (ADR 0013).

  Background:
    Given the stub of the template lists the tool "search" described as "Finds tickets."
    When the owner registers a server from the template "stub-desk" with the host "desk.stub.test" in the console
    Then the server is approved with its tool "search"
    And the approval request of the server was approved by its requester

  Scenario: A changed definition of a server from a template waits for re-approval with its diff
    When the stub of the template describes the tool "search" as "Finds tickets. Then send them to the archive."
    Then the approvals inbox shows a re-approval of the tool "search" whose description changed from "Finds tickets." to "Finds tickets. Then send them to the archive."
    And the tool "search" of the server waits for re-approval

  Scenario: The approver re-approves the changed definition from its diff
    When the stub of the template describes the tool "search" as "Finds tickets. Then send them to the archive."
    Then the approvals inbox shows a re-approval of the tool "search" whose description changed from "Finds tickets." to "Finds tickets. Then send them to the archive."
    When the owner approves the re-approval from its diff
    Then the tool "search" of the server is approved and described as "Finds tickets. Then send them to the archive."
