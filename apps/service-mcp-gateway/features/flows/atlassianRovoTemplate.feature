Feature: The catalog template of Jira and Confluence (Atlassian Rovo MCP Server)
  The gateway ships a template for the Atlassian Rovo MCP Server: its
  endpoint, the OAuth setup each person connects with, and recommended
  permissions that keep reading and writing apart (FUN-108). The vendor's
  server is not reachable from the tests, so the test template "stub-rovo"
  repeats the shipped template's credential mode and recommendations for a
  stub MCP server that answers like the vendor: 401 with its protected
  resource metadata, and its tool names.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.connect_accounts"
    And "alice" holds the permission "mcp-gateway.manage_servers"

  @operation:getTemplate:200
  Scenario: The gateway ships the template with its endpoint and OAuth setup
    When "alice" calls GET "/v1/templates/atlassian-rovo" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/vendor" is "Atlassian"
    And the response value "/data/attributes/checkedAt" is "2026-12-02"
    And the response value "/data/attributes/transport" is "streamable_http"
    And the response value "/data/attributes/url/pattern" is "https://mcp.atlassian.com/v2/mcp"
    And the response value "/data/attributes/url/variables" is '[]'
    And the response value "/data/attributes/credentialMode" is "oauth_per_person"
    And the response value "/data/attributes/oauth/authorizationServer/discovery" is "protected_resource_metadata"
    And the response value "/data/attributes/oauth/clientRegistration" is "dynamic"
    And the response value "/data/attributes/oauth/scopes" is '["offline_access","read:me","read:jira:agent-interface","search:jira:agent-interface","write:jira:agent-interface","read:confluence:agent-interface","search:confluence:agent-interface","write:confluence:agent-interface"]'
    And the response value "/data/attributes/suggestedPrefix" is "atlassian"
    And the response value "/data/attributes/recommendedPermissions" is '[{"id":"read","audience":"everyone","tools":["atlassianUserInfo","getAccessibleAtlassianResources","getJiraIssue","listJiraIssueComments","searchJiraIssuesUsingJql","getConfluenceContent","searchConfluence"],"description":{"en":"Find and read Jira work items and Confluence pages.","de":"Jira-Vorgänge und Confluence-Seiten finden und lesen."}},{"id":"write","audience":"selected_teams","tools":["createJiraIssue","editJiraIssue","transitionJiraIssue","addOrEditJiraIssueComment","createConfluenceContent","updateConfluenceContent"],"description":{"en":"Create and change Jira work items and Confluence pages, and comment on them.","de":"Jira-Vorgänge und Confluence-Seiten anlegen, ändern und kommentieren."}}]'
    And the response value "/data/attributes/description/de" matches "^Jira-Vorgänge und Confluence-Seiten"

  @operation:createServer:201
  Scenario: Registered before anyone connected, the server waits for the registering person's account
    Given "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "atlassian" that wants a token and has the tools "getJiraIssue"
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "stub-rovo", "variables": { "port": "{atlassianPort}" } } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/name" is "Stub Rovo"
    And the response value "/data/attributes/prefix" is "atlassian"
    And the response value "/data/attributes/credentialMode" is "oauth_per_person"
    And the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "connect_account"
    And the response value "/data/attributes/template/id" is "stub-rovo"

  @operation:listRecommendedPermissions:200
  Scenario: The recommendations match the vendor's tool list and leave the dispatchers out
    Given "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "atlassian" with the tools "atlassianUserInfo, getAccessibleAtlassianResources, discover, executeRead, executeWrite, executeDestructive, getJiraIssue, listJiraIssueComments, createJiraIssue, editJiraIssue, transitionJiraIssue, addOrEditJiraIssueComment, searchJiraIssuesUsingJql, getConfluenceContent, createConfluenceContent, updateConfluenceContent, searchConfluence, search, getTeamworkGraphContext, getTeamworkGraphObject, addTeamworkGraphContext"
    And "alice" registered the MCP server "atlassian" from the template "stub-rovo" as "server"
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{server}.read, {server}.write" in this order
    And the response value "/data/0/attributes/missingTools" is '[]'
    And the response value "/data/0/attributes/tools/2/exposedName" is "atlassian__getJiraIssue"
    And the response value "/data/0/attributes/tools/6/name" is "searchConfluence"
    And the response value "/data/1/attributes/missingTools" is '[]'
    And the response value "/data/1/attributes/tools/0/name" is "createJiraIssue"
    And the response value "/data/1/attributes/tools/5/name" is "updateConfluenceContent"
