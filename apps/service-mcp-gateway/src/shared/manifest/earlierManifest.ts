import { defineManifest } from "@funduslabs/manifest";
import { schemaFragment } from "@fundusstack/mcp-gateway-authz";
import { eventTypes, slug } from "@fundusstack/mcp-gateway-contracts";
import packageJson from "../../../package.json" with { type: "json" };

/** The prefix of the event types in the earlier format, `mcp_gateway.<resource>_<event>`. */
const EARLIER_EVENT_PREFIX = "mcp_gateway";

/**
 * @deprecated The gateway's manifest in the earlier format, manifest version 1.
 * The service serves this object at `/fundus-manifest.json` for platforms
 * from before `/.well-known/fundus-manifest`, where it serves the manifest
 * it builds from this one, until no supported platform reads the earlier
 * path (FUN-130 part B). `version` is
 * the service's version. It declares the tenant-wide permissions, the
 * SpiceDB schema fragment and every event type of the event catalogue in
 * the earlier format: `mcp-gateway.server.registered` is
 * `mcp_gateway.server_registered`, the type under which the gateway
 * delivers it to fundus-platform 0.2. The console's navigation and
 * extension points are part of its module configuration
 * (`module-mcp-gateway`), which only a platform that loads module
 * configurations reads.
 */
export const earlierManifest = defineManifest({
  manifestVersion: 1,
  id: slug,
  name: { en: "MCP Gateway", de: "MCP-Gateway" },
  description: {
    en: "Approve, govern and audit every access of AI agents to internal systems via MCP.",
    de: "Jeden Zugriff von KI-Agenten auf interne Systeme über MCP freigeben, steuern und nachweisen.",
  },
  version: packageJson.version,
  requiredPlatformVersion: "^0.2",
  eventPrefix: EARLIER_EVENT_PREFIX,
  module: { entry: "/mf-manifest.json" },
  permissions: [
    {
      name: "manage_servers",
      label: { en: "Manage MCP servers", de: "MCP-Server verwalten" },
      description: {
        en: "Register, change and remove servers and virtual servers, and grant and revoke access to their tools, prompts and resources.",
        de: "Server und virtuelle Server registrieren, ändern und entfernen sowie Zugriff auf ihre Tools, Prompts und Ressourcen gewähren und entziehen.",
      },
    },
    {
      name: "approve_servers",
      label: { en: "Approve MCP servers", de: "MCP-Server freigeben" },
      description: {
        en: "Approve or reject servers and tool or prompt definitions, also after a change, and switch observe mode on or off.",
        de: "Server sowie Tool- und Prompt-Definitionen freigeben oder ablehnen, auch nach einer Änderung, und den Beobachtungsmodus schalten.",
      },
    },
    {
      name: "read_audit",
      label: { en: "Read the MCP audit log", de: "MCP-Audit-Log lesen" },
      description: {
        en: "Read and export the pseudonymised audit log of every call through the gateway.",
        de: "Das pseudonymisierte Audit-Log aller Aufrufe über das Gateway lesen und exportieren.",
      },
    },
    {
      name: "reidentify_audit",
      label: { en: "Re-identify audit records", de: "Audit-Einträge re-identifizieren" },
      description: {
        en: "Request or approve the re-identification of a pseudonym in the audit log, with a second person approving.",
        de: "Die Re-Identifizierung eines Pseudonyms im Audit-Log beantragen oder als zweite Person genehmigen.",
      },
    },
    {
      name: "use_kill_switch",
      label: { en: "Use the MCP kill switch", de: "MCP-Notabschaltung verwenden" },
      description: {
        en: "Stop a server, a tool, a prompt or a person immediately, and release them again.",
        de: "Einen Server, ein Tool, einen Prompt oder eine Person sofort stoppen und wieder freigeben.",
      },
    },
  ],
  schema: schemaFragment,
  events: eventTypes.map((type) => {
    const [, resource, event] = type.split(".");
    return `${EARLIER_EVENT_PREFIX}.${resource}_${event}`;
  }),
  oauthResources: ["/v1/mcp/{id}"],
});
