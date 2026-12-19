import type { ITemplate } from "@fundusstack/mcp-gateway-sdk";

/** Two catalog templates: Atlassian's Rovo server with OAuth per person, and a service desk with a site variable. */
export const fixtureTemplates: ITemplate[] = [
  {
    id: "atlassian-rovo",
    version: 1,
    vendor: "Atlassian",
    name: "Jira and Confluence",
    description: {
      en: "Jira work items and Confluence pages through the Atlassian Rovo MCP Server.",
      de: "Jira-Vorgänge und Confluence-Seiten über den Atlassian Rovo MCP Server.",
    },
    checkedAt: "2026-12-02",
    transport: "streamable_http",
    url: { pattern: "https://mcp.atlassian.com/v2/mcp", variables: [] },
    credentialMode: "oauth_per_person",
    oauth: {
      authorizationServer: { discovery: "protected_resource_metadata" },
      clientRegistration: "dynamic",
      scopes: ["read:jira-work"],
    },
    suggestedPrefix: "atlassian",
    recommendedPermissions: [],
    toolDescriptions: {},
  },
  {
    id: "service-desk",
    version: 2,
    vendor: "Example Corp",
    name: "Service desk",
    description: {
      en: "Tickets of the internal service desk.",
      de: "Tickets des internen Service Desks.",
    },
    checkedAt: "2026-11-30",
    transport: "streamable_http",
    url: {
      pattern: "https://{site}.desk.example.com/mcp",
      variables: [
        {
          name: "site",
          label: { en: "Site name", de: "Name der Site" },
          pattern: "^[a-z][a-z0-9-]{0,62}$",
          example: "acme",
        },
      ],
    },
    credentialMode: "none",
    oauth: null,
    suggestedPrefix: "desk",
    recommendedPermissions: [],
    toolDescriptions: {},
  },
];
