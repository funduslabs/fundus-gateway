import type { z } from "zod";
import type { templateSchema } from "../schemas/templateSchema.ts";

/**
 * ServiceNow's own MCP server, served by each instance from the MCP Server
 * Console (plugin `sn_mcp_server`): the Quickstart server
 * `sn_mcp_server_default` (FUN-87). The vendor research, its sources and
 * the open points are in `docs/templates/servicenow.md`.
 *
 * - The URL names the Quickstart server: placeholders stand only in the
 *   host (ADR 0010 §2), and the tools of other servers of the console are
 *   chosen per instance, so there is nothing to recommend for them. Such a
 *   server is registered without a template or from an installation's own.
 * - Each person signs in with their ServiceNow account (authorization code
 *   grant), so ServiceNow's roles and ACLs apply to every call; the client
 *   is an inbound integration the installation registers by hand and sets on
 *   the server's credentials with `client_secret_post` (ADR 0025 §1).
 * - The issuer is the instance, the `issuer` its metadata names; discovery
 *   by the protected resource metadata would find the MCP URL instead.
 */
export const serviceNowTemplate = {
  id: "servicenow",
  version: 1,
  vendor: "ServiceNow",
  name: "MCP Server Console (Quickstart)",
  description: {
    en: "ServiceNow's own MCP server on your instance: the Quickstart server of the MCP Server Console. Depending on the applications installed (ITSM, CSM), its tools look up and summarise incidents and cases. Each person signs in with their ServiceNow account, so ServiceNow's roles and ACLs apply. ServiceNow processes the data in a central environment, possibly in another region or at a cloud provider. Needs Zurich or later with a Now Assist entitlement and an OAuth inbound integration (authorization code grant, JWT tokens) in the Machine Identity Console.",
    de: "Der MCP-Server von ServiceNow auf Ihrer Instanz: der Quickstart-Server der MCP Server Console. Je nach installierten Anwendungen (ITSM, CSM) finden und fassen seine Tools Incidents und Cases zusammen. Jede Person meldet sich mit ihrem ServiceNow-Konto an, daher gelten die Rollen und ACLs von ServiceNow. ServiceNow verarbeitet die Daten in einer zentralen Umgebung, möglicherweise in einer anderen Region oder bei einem Cloud-Anbieter. Benötigt Zurich oder neuer mit einer Now-Assist-Berechtigung und eine OAuth-Inbound-Integration (Authorization Code Grant, JWT-Tokens) in der Machine Identity Console.",
  },
  checkedAt: "2026-12-03",
  transport: "streamable_http",
  url: {
    pattern: "https://{instance}.service-now.com/sncapps/mcp-server/mcp/sn_mcp_server_default",
    variables: [
      {
        name: "instance",
        label: { en: "Instance name", de: "Instanzname" },
        pattern: "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?",
        example: "example",
      },
    ],
  },
  credentialMode: "oauth_per_person",
  oauth: {
    authorizationServer: { discovery: "issuer", issuer: "https://{instance}.service-now.com" },
    clientRegistration: "pre_registered",
    scopes: ["mcp_server"],
  },
  suggestedPrefix: "servicenow",
  recommendedPermissions: [
    {
      id: "incidents",
      audience: "everyone",
      tools: ["lookup_incident_records", "incident_summarization"],
      description: {
        en: "Look up and summarise incidents. Each person sees only the incidents ServiceNow lets them see.",
        de: "Incidents suchen und zusammenfassen. Jede Person sieht nur die Incidents, die ServiceNow ihr zeigt.",
      },
    },
    {
      id: "cases",
      audience: "selected_teams",
      tools: ["lookup_case_records", "case_summarization"],
      description: {
        en: "Look up and summarise HR and customer service cases. They hold personal data: grant them to the teams that work these cases.",
        de: "HR- und Kundenservice-Cases suchen und zusammenfassen. Sie enthalten personenbezogene Daten: nur für die Teams, die diese Cases bearbeiten.",
      },
    },
  ],
  toolDescriptions: {
    lookup_incident_records: {
      en: "Finds incidents in ServiceNow.",
      de: "Findet Incidents in ServiceNow.",
    },
    incident_summarization: {
      en: "Summarises a ServiceNow incident.",
      de: "Fasst einen Incident in ServiceNow zusammen.",
    },
    lookup_case_records: {
      en: "Finds HR or customer service cases in ServiceNow.",
      de: "Findet HR- oder Kundenservice-Cases in ServiceNow.",
    },
    case_summarization: {
      en: "Summarises a ServiceNow HR or customer service case.",
      de: "Fasst einen HR- oder Kundenservice-Case in ServiceNow zusammen.",
    },
  },
} as const satisfies z.input<typeof templateSchema>;
