Feature: An MCP client connects to a virtual server and signs the person in
  "Connect" in Claude, Cursor or VS Code, end to end against the real
  platform and gateway images of the bundle (ADR 0021): the client starts
  from the MCP URL of the client setup, which holds no secret, finds the
  platform's authorization server through the gateway's `401`, registers
  itself (RFC 7591), sends the person's browser through sign-in and consent
  with PKCE, receives a token bound to the MCP Gateway and lists the tools
  through the platform proxy. The bundle was set up once before: the owner
  of the tenant registered a stub MCP server with the tool `search` and
  bundled it in the virtual server `support`.

  Background:
    Given the person reads the client setup of the virtual server "support" in the console

  Scenario: The first connection signs the person in and lists the tools
    When "Claude" calls the MCP URL without a token
    Then the answer is 401 with a challenge naming the resource metadata of the MCP URL
    When "Claude" reads the resource metadata
    Then the protected resource is the MCP URL, with the platform as its authorization server
    When "Claude" reads the authorization server's metadata
    Then the authorization server offers registration, the code flow and PKCE with S256
    When "Claude" registers itself
    And "Claude" sends a new browser to authorize access to the MCP URL
    Then the browser is sent to sign in
    When the person signs in with the code from the mail
    Then the browser is sent to the consent screen for the product "mcp-gateway"
    When the person approves the access
    Then "Claude" receives a code for its request
    When "Claude" exchanges the code for a token
    Then "Claude" holds an access token and a refresh token
    And the platform's own API refuses the token of "Claude"
    And "Claude" lists the tools of the virtual server at the MCP URL

  Scenario: A second connection with the person's console session needs no sign-in
    Given "Claude" signed the person in
    When "Cursor" registers itself
    And "Cursor" sends the console session to authorize access to the MCP URL
    Then the browser is sent to the consent screen for the product "mcp-gateway"
    When the person approves the access
    Then "Cursor" receives a code for its request
    When "Cursor" exchanges the code for a token
    Then "Cursor" lists the tools of the virtual server at the MCP URL
    When "Claude" sends the console session to authorize access to the MCP URL
    Then "Claude" receives a code for its request
    When "Claude" exchanges the code for a token
    Then "Claude" lists the tools of the virtual server at the MCP URL

  Scenario: Revoking the application in the platform stops the client
    Given "Claude" signed the person in
    And "Claude" lists the tools of the virtual server at the MCP URL
    When the person revokes the application of "Claude" in the platform
    Then the MCP URL refuses the token of "Claude" with a new challenge
    And the platform refuses the refresh token of "Claude"

  # Pending: granting a tool needs the server's relationships in SpiceDB,
  # which the real platform refuses today. Approving a server writes
  # `mcp_gateway/server#approved@user:*` (and `service_account:*`, ADR 0009),
  # and the platform's relationship API (`subjectRefSchema` of
  # service-platform 0.2.1) refuses wildcard subjects with `400`, while the
  # fake platform of `@funduslabs/testing` accepts them. The outbox keeps
  # retrying the write. Until fundusstack accepts them, the grant answers `404` and
  # `tools/list` stays empty. Run it with `E2E_PROFILE=pending e2e/run.sh`.
  @pending
  Scenario: The tools the person was granted are listed
    Given "Claude" signed the person in
    And the owner granted the tools of the server "jira" to themself
    Then "Claude" lists the tools "jira__search" at the MCP URL
