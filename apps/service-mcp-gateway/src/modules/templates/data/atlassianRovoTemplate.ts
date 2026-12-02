/**
 * Jira and Confluence through the Atlassian Rovo MCP Server (FUN-108).
 *
 * Checked on 2026-12-02 against the vendor's documentation and the live
 * server:
 * - Endpoint `https://mcp.atlassian.com/v2/mcp` (v1 moves to the v2 tools
 *   on 2027-03-01): https://developer.atlassian.com/cloud/rovo-mcp/ and
 *   https://support.atlassian.com/atlassian-ai-gateway/docs/how-to-upgrade-from-atlassian-mcp-v1-to-atlassian-mcp-v2/
 * - OAuth 2.1 per person, scopes `<action>:<product>:agent-interface`:
 *   https://developer.atlassian.com/cloud/rovo-mcp/guides/authentication-and-authorization/
 * - Tool names and permission groups (`read_jira`, `write_confluence`, ...):
 *   https://developer.atlassian.com/cloud/rovo-mcp/guides/supported-tools/
 * - Live: an unauthenticated `initialize` answers `401` with
 *   `WWW-Authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource/v2/mcp"`;
 *   that metadata names an `auth.atlassian.com` authorization server whose
 *   metadata has a `registration_endpoint` (dynamic client registration)
 *   and `client_id_metadata_document_supported: true`.
 *
 * The default tool list holds the primary tools plus `discover` and the
 * dispatchers `executeRead`/`executeWrite`/`executeDestructive`, which run
 * further tools of their risk tier that the gateway sees, pins and audits
 * as one tool. The recommendations therefore name only the primary tools;
 * an administrator grants a dispatcher explicitly, if at all. The scopes
 * are the outer bound of the token: only the Jira and Confluence read,
 * search and write scopes, never `delete:` or `manage:`. They hold for the
 * whole template, so a person granted only the read tools still consents
 * to the write scopes; narrower consent per audience is for FUN-82.
 */
export const atlassianRovoTemplate = {
  id: "atlassian-rovo",
  version: 1,
  vendor: "Atlassian",
  name: "Jira and Confluence (Rovo MCP Server)",
  description: {
    en: "Jira work items and Confluence pages through the Atlassian Rovo MCP Server of Atlassian Cloud. Each person connects their own Atlassian account; calls run with that person's Jira and Confluence permissions.",
    de: "Jira-Vorgänge und Confluence-Seiten über den Atlassian Rovo MCP Server von Atlassian Cloud. Jede Person verbindet ihr eigenes Atlassian-Konto; Aufrufe laufen mit den Jira- und Confluence-Berechtigungen dieser Person.",
  },
  checkedAt: "2026-12-02",
  transport: "streamable_http",
  url: { pattern: "https://mcp.atlassian.com/v2/mcp", variables: [] },
  credentialMode: "oauth_per_person",
  oauth: {
    authorizationServer: { discovery: "protected_resource_metadata" },
    clientRegistration: "dynamic",
    scopes: [
      "offline_access",
      "read:me",
      "read:jira:agent-interface",
      "search:jira:agent-interface",
      "write:jira:agent-interface",
      "read:confluence:agent-interface",
      "search:confluence:agent-interface",
      "write:confluence:agent-interface",
    ],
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
      description: {
        en: "Find and read Jira work items and Confluence pages.",
        de: "Jira-Vorgänge und Confluence-Seiten finden und lesen.",
      },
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
      description: {
        en: "Create and change Jira work items and Confluence pages, and comment on them.",
        de: "Jira-Vorgänge und Confluence-Seiten anlegen, ändern und kommentieren.",
      },
    },
  ],
  toolDescriptions: {
    atlassianUserInfo: {
      en: "Shows the connected Atlassian account.",
      de: "Zeigt das verbundene Atlassian-Konto.",
    },
    getAccessibleAtlassianResources: {
      en: "Lists the Atlassian sites the connected account can reach.",
      de: "Listet die Atlassian-Sites, die das verbundene Konto erreicht.",
    },
    getJiraIssue: { en: "Reads a Jira work item.", de: "Liest einen Jira-Vorgang." },
    listJiraIssueComments: {
      en: "Lists the comments of a Jira work item.",
      de: "Listet die Kommentare eines Jira-Vorgangs.",
    },
    searchJiraIssuesUsingJql: {
      en: "Finds Jira work items with JQL.",
      de: "Findet Jira-Vorgänge mit JQL.",
    },
    getConfluenceContent: {
      en: "Reads a Confluence page or other content.",
      de: "Liest eine Confluence-Seite oder anderen Inhalt.",
    },
    searchConfluence: { en: "Finds Confluence content.", de: "Findet Confluence-Inhalte." },
    createJiraIssue: { en: "Creates a Jira work item.", de: "Legt einen Jira-Vorgang an." },
    editJiraIssue: { en: "Changes a Jira work item.", de: "Ändert einen Jira-Vorgang." },
    transitionJiraIssue: {
      en: "Moves a Jira work item to another status.",
      de: "Setzt einen Jira-Vorgang in einen anderen Status.",
    },
    addOrEditJiraIssueComment: {
      en: "Adds or changes a comment on a Jira work item.",
      de: "Fügt einen Kommentar zu einem Jira-Vorgang hinzu oder ändert ihn.",
    },
    createConfluenceContent: {
      en: "Creates a Confluence page or other content.",
      de: "Legt eine Confluence-Seite oder anderen Inhalt an.",
    },
    updateConfluenceContent: {
      en: "Changes a Confluence page or other content.",
      de: "Ändert eine Confluence-Seite oder anderen Inhalt.",
    },
    discover: {
      en: "Finds further Jira and Confluence tools that the dispatchers run.",
      de: "Findet weitere Jira- und Confluence-Tools, die die Dispatcher ausführen.",
    },
    executeRead: {
      en: "Dispatcher: runs any further reading tool the connected account's scopes allow.",
      de: "Dispatcher: führt jedes weitere lesende Tool aus, das die Scopes des verbundenen Kontos erlauben.",
    },
    executeWrite: {
      en: "Dispatcher: runs any further changing tool the connected account's scopes allow.",
      de: "Dispatcher: führt jedes weitere ändernde Tool aus, das die Scopes des verbundenen Kontos erlauben.",
    },
    executeDestructive: {
      en: "Dispatcher: runs further tools of the destructive risk tier, such as deleting.",
      de: "Dispatcher: führt weitere Tools der destruktiven Risikostufe aus, etwa zum Löschen.",
    },
  },
};
