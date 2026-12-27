import { schemaFragment } from "@fundusstack/mcp-gateway-authz";
import { DEMO_FEATURES, SLUG } from "@fundusstack/mcp-gateway-contracts";
import type { IFundusManifestSource } from "@fundusstack/platform-sdk/manifest";

/**
 * The gateway's manifest, served at `/.well-known/fundus-manifest`: slug,
 * names, the platform versions it works with, the tenant-wide permissions
 * besides `mcp-gateway.use` (`reidentify_audit` and `connect_accounts` only
 * for people, which the platform enforces), the features that are off in demos, the SpiceDB schema fragment, the events that
 * are notifications (`mcp-gateway.<resource>.<event>`, the types the
 * gateway sends) and the OAuth protected resources below
 * `/api/mcp-gateway`. The console's pages,
 * navigation and extension points are its module configuration
 * (`module-mcp-gateway`), which the platform loads from the module's files.
 */
export const manifest: IFundusManifestSource = {
  slug: SLUG,
  name: { en: "MCP Gateway", de: "MCP-Gateway" },
  description: {
    en: "Approve, govern and audit every access of AI agents to internal systems via MCP.",
    de: "Jeden Zugriff von KI-Agenten auf interne Systeme über MCP freigeben, steuern und nachweisen.",
  },
  requiredPlatformVersion: "^0.85",
  permissions: [
    {
      name: "manage_servers",
      title: { en: "Manage MCP servers", de: "MCP-Server verwalten" },
      description: {
        en: "Register, change and remove servers and virtual servers, and grant and revoke access to their tools, prompts and resources.",
        de: "Server und virtuelle Server registrieren, ändern und entfernen sowie Zugriff auf ihre Tools, Prompts und Ressourcen gewähren und entziehen.",
      },
    },
    {
      name: "approve_servers",
      title: { en: "Approve MCP servers", de: "MCP-Server freigeben" },
      description: {
        en: "Approve or reject servers and tool or prompt definitions, also after a change, and switch observe mode on or off.",
        de: "Server sowie Tool- und Prompt-Definitionen freigeben oder ablehnen, auch nach einer Änderung, und den Beobachtungsmodus schalten.",
      },
    },
    {
      name: "read_audit",
      title: { en: "Read the MCP audit log", de: "MCP-Audit-Log lesen" },
      description: {
        en: "Read and export the pseudonymised audit log of every call through the gateway.",
        de: "Das pseudonymisierte Audit-Log aller Aufrufe über das Gateway lesen und exportieren.",
      },
    },
    {
      name: "reidentify_audit",
      title: { en: "Re-identify audit records", de: "Audit-Einträge re-identifizieren" },
      description: {
        en: "Request or approve the re-identification of a pseudonym in the audit log, with a second person approving.",
        de: "Die Re-Identifizierung eines Pseudonyms im Audit-Log beantragen oder als zweite Person genehmigen.",
      },
      isPeopleOnly: true,
    },
    {
      name: "connect_accounts",
      title: { en: "Connect own accounts", de: "Eigene Konten verbinden" },
      description: {
        en: "Connect one's own account at an MCP server that each person signs in to.",
        de: "Das eigene Konto bei einem MCP-Server verbinden, bei dem sich jede Person selbst anmeldet.",
      },
      isPeopleOnly: true,
    },
    {
      name: "use_kill_switch",
      title: { en: "Use the MCP kill switch", de: "MCP-Notabschaltung verwenden" },
      description: {
        en: "Stop a server, a tool, a prompt or a person immediately, and release them again.",
        de: "Einen Server, ein Tool, einen Prompt oder eine Person sofort stoppen und wieder freigeben.",
      },
    },
    {
      name: "manage_settings",
      title: { en: "Manage the MCP gateway's settings", de: "Einstellungen des MCP-Gateways verwalten" },
      description: {
        en: "Change the rules of the gateway, such as a second person for server approvals. Not for people who approve servers: they could switch the rule off for their own.",
        de: "Die Regeln des Gateways ändern, etwa die zweite Person für Server-Freigaben. Nicht für Personen, die Server freigeben: Sie könnten die Regel für eigene Server abschalten.",
      },
    },
  ],
  demoFeatures: DEMO_FEATURES,
  schema: schemaFragment,
  notifications: [
    {
      event: "mcp-gateway.server.registered",
      title: { en: "MCP server waits for approval", de: "MCP-Server wartet auf Freigabe" },
      body: {
        en: "A new MCP server was registered. Agents can use it once it is approved.",
        de: "Ein neuer MCP-Server wurde registriert. Agenten können ihn nutzen, sobald er freigegeben ist.",
      },
    },
    {
      event: "mcp-gateway.tool.definition_changed",
      title: { en: "Tool definition changed", de: "Tool-Definition geändert" },
      body: {
        en: "A tool of an MCP server changed its definition. Check the change and approve it again.",
        de: "Ein Tool eines MCP-Servers hat seine Definition geändert. Prüfen Sie die Änderung und geben Sie sie erneut frei.",
      },
    },
    {
      event: "mcp-gateway.prompt.definition_changed",
      title: { en: "Prompt definition changed", de: "Prompt-Definition geändert" },
      body: {
        en: "A prompt of an MCP server changed its definition. Check the change and approve it again.",
        de: "Ein Prompt eines MCP-Servers hat seine Definition geändert. Prüfen Sie die Änderung und geben Sie sie erneut frei.",
      },
    },
    {
      event: "mcp-gateway.kill_switch.triggered",
      title: { en: "Kill switch triggered", de: "Notabschaltung ausgelöst" },
      body: {
        en: "A kill switch stopped access through the MCP gateway until it is released.",
        de: "Eine Notabschaltung hat den Zugriff über das MCP-Gateway gestoppt, bis sie aufgehoben wird.",
      },
    },
    {
      event: "mcp-gateway.reidentification.requested",
      title: { en: "Re-identification requested", de: "Re-Identifizierung beantragt" },
      body: {
        en: "Someone asked to re-identify a pseudonym in the MCP audit log. A second person has to approve it.",
        de: "Jemand möchte ein Pseudonym im MCP-Audit-Log re-identifizieren. Eine zweite Person muss das genehmigen.",
      },
    },
  ],
  oauthResources: ["/v1/mcp/{virtualServer}"],
};
