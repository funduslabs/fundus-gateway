/** The port variable of every test template, which points it at a stub MCP server on loopback. */
const stubUrl = {
  pattern: "http://127.0.0.1:{port}/mcp",
  variables: [
    {
      name: "port",
      label: { en: "Port", de: "Port" },
      pattern: "[0-9]{2,5}",
      example: "8443",
    },
  ],
};

/**
 * The catalog templates of the test runs, written as files into the
 * configuration's `templates.files` (ADR 0010 §3): templates for the stub
 * MCP server on loopback, whose port is their URL variable. `stub-rovo`
 * repeats the credential mode, OAuth setup and recommendations of the
 * shipped `atlassian-rovo` (features/flows/atlassianRovoTemplate.feature
 * asserts both), so the features check the `401` that leads to
 * `connect_account` and that the vendor's tool names resolve. `stub-servicenow`
 * does the same for the opt-in `servicenow` of `docs/templates/servicenow.json`
 * (features/flows/serviceNowTemplate.feature),
 * its issuer filled with the port like the instance's host.
 * `stub-microsoft-365` does the same for the opt-in `microsoft-365` of
 * `docs/templates/microsoft-365.json` (features/flows/microsoft365Template.feature),
 * with its tenant ID in the issuer.
 */
export const testTemplates: readonly Record<string, unknown>[] = [
  {
    id: "stub-tracker",
    version: 3,
    vendor: "Stub Labs",
    name: "Stub Tracker",
    description: {
      en: "Issues of the stub tracker.",
      de: "Vorgänge des Stub-Trackers.",
    },
    checkedAt: "2026-12-01",
    transport: "streamable_http",
    url: stubUrl,
    credentialMode: "none",
    oauth: null,
    suggestedPrefix: "tracker",
    recommendedPermissions: [
      {
        id: "read",
        audience: "everyone",
        tools: ["search", "get_issue"],
        description: { en: "Read issues.", de: "Vorgänge lesen." },
      },
      {
        id: "write",
        audience: "selected_teams",
        tools: ["create_issue", "delete_project"],
        description: { en: "Change issues.", de: "Vorgänge ändern." },
      },
    ],
    toolDescriptions: {
      search: { en: "Finds issues by text.", de: "Findet Vorgänge nach Text." },
    },
  },
  {
    id: "stub-sso",
    version: 1,
    vendor: "Stub Labs",
    name: "Stub SSO",
    description: {
      en: "A stub server each person signs in to.",
      de: "Ein Stub-Server, bei dem sich jede Person anmeldet.",
    },
    checkedAt: "2026-11-30",
    transport: "streamable_http",
    url: stubUrl,
    credentialMode: "oauth_per_person",
    oauth: {
      authorizationServer: { discovery: "protected_resource_metadata" },
      clientRegistration: "client_id_metadata_document",
      scopes: ["read", "write"],
    },
    suggestedPrefix: "sso",
    recommendedPermissions: [],
  },
  {
    id: "stub-rovo",
    version: 1,
    vendor: "Stub Labs",
    name: "Stub Rovo",
    description: {
      en: "A stub of the Atlassian Rovo MCP Server.",
      de: "Ein Stub des Atlassian Rovo MCP Servers.",
    },
    checkedAt: "2026-12-02",
    transport: "streamable_http",
    url: stubUrl,
    credentialMode: "oauth_per_person",
    oauth: {
      authorizationServer: { discovery: "protected_resource_metadata" },
      clientRegistration: "dynamic",
      scopes: ["offline_access", "read:jira:agent-interface"],
    },
    suggestedPrefix: "atlassian",
    recommendedPermissions: [
      {
        id: "read",
        audience: "everyone",
        tools: [
          "atlassianUserInfo",
          "getAccessibleAtlassianResources",
          "getJiraIssue",
          "listJiraIssueComments",
          "searchJiraIssuesUsingJql",
          "getConfluenceContent",
          "searchConfluence",
        ],
        description: { en: "Read.", de: "Lesen." },
      },
      {
        id: "write",
        audience: "selected_teams",
        tools: [
          "createJiraIssue",
          "editJiraIssue",
          "transitionJiraIssue",
          "addOrEditJiraIssueComment",
          "createConfluenceContent",
          "updateConfluenceContent",
        ],
        description: { en: "Write.", de: "Schreiben." },
      },
    ],
  },
  {
    id: "stub-servicenow",
    version: 1,
    vendor: "Stub Labs",
    name: "Stub ServiceNow",
    description: {
      en: "A stub of the ServiceNow MCP Server Console.",
      de: "Ein Stub der ServiceNow MCP Server Console.",
    },
    checkedAt: "2026-12-03",
    transport: "streamable_http",
    url: stubUrl,
    credentialMode: "oauth_per_person",
    oauth: {
      authorizationServer: { discovery: "issuer", issuer: "http://127.0.0.1:{port}" },
      clientRegistration: "pre_registered",
      scopes: ["mcp_server"],
    },
    suggestedPrefix: "servicenow",
    recommendedPermissions: [
      {
        id: "incidents",
        audience: "everyone",
        tools: ["lookup_incident_records", "incident_summarization"],
        description: { en: "Incidents.", de: "Incidents." },
      },
      {
        id: "cases",
        audience: "selected_teams",
        tools: ["lookup_case_records", "case_summarization"],
        description: { en: "Cases.", de: "Cases." },
      },
    ],
  },
  {
    id: "stub-microsoft-365",
    version: 1,
    vendor: "Stub Labs",
    name: "Stub Microsoft 365",
    description: {
      en: "A stub of Microsoft's Work IQ MCP server.",
      de: "Ein Stub des Work-IQ-MCP-Servers von Microsoft.",
    },
    checkedAt: "2026-12-02",
    transport: "streamable_http",
    url: {
      ...stubUrl,
      variables: [
        ...stubUrl.variables,
        {
          name: "tenantId",
          label: { en: "Directory (tenant) ID", de: "Verzeichnis-ID" },
          pattern: "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
          example: "00000000-0000-0000-0000-000000000000",
        },
      ],
    },
    credentialMode: "oauth_per_person",
    oauth: {
      authorizationServer: {
        discovery: "issuer",
        issuer: "https://login.microsoftonline.com/{tenantId}/v2.0",
      },
      clientRegistration: "pre_registered",
      scopes: [
        "api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask",
        "api://workiq.svc.cloud.microsoft/WorkIQ.Read",
        "offline_access",
      ],
    },
    suggestedPrefix: "m365",
    recommendedPermissions: [
      {
        id: "read",
        audience: "everyone",
        tools: [
          "fetch",
          "fetch_blob",
          "call_function",
          "ask",
          "retrieve",
          "list_agents",
          "get_schema",
          "search_paths",
        ],
        description: { en: "Read.", de: "Lesen." },
      },
      {
        id: "write",
        audience: "selected_teams",
        tools: ["create_entity", "update_entity"],
        description: { en: "Write.", de: "Schreiben." },
      },
      {
        id: "delete",
        audience: "selected_teams",
        tools: ["delete_entity"],
        description: { en: "Delete.", de: "Löschen." },
      },
      {
        id: "act",
        audience: "selected_teams",
        tools: ["do_action"],
        description: { en: "Act.", de: "Handeln." },
      },
    ],
  },
];
