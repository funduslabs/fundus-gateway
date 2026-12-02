import { atlassianRovoTemplate } from "../../src/modules/templates/data/atlassianRovoTemplate.ts";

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
 * MCP server on loopback, whose port is their URL variable. `stub-rovo` is
 * the shipped `atlassian-rovo` with only its id, vendor, name and URL
 * changed, so the features check its credential mode (the `401` that
 * leads to `connect_account`) and that its tool names resolve.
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
  { ...atlassianRovoTemplate, id: "stub-rovo", vendor: "Stub Labs", name: "Stub Rovo", url: stubUrl },
];
