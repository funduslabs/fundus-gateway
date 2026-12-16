import { defineManifest } from "@funduslabs/manifest";
import packageJson from "../package.json" with { type: "json" };
import { eventTypes } from "./events/eventTypes.ts";
import { schemaFragment } from "./schemaFragment.ts";
import { slots } from "./slots.ts";
import { slug } from "./slug.ts";

/** The prefix of the event types in the earlier format, `mcp_gateway.<resource>_<event>`. */
const EARLIER_EVENT_PREFIX = "mcp_gateway";

/**
 * @deprecated The gateway's manifest in the earlier format, manifest version 1.
 * The service serves this object at `/fundus-manifest.json` for platforms
 * from before `/.well-known/fundus-manifest`, where it serves the manifest
 * it builds from this one, until no supported platform reads the earlier
 * path (FUN-130 part B). `version` is
 * this package's version, the one slot fills of other products target. It
 * declares the console's navigation, the tenant-wide permissions,
 * the SpiceDB schema fragment and every event type of
 * the event catalogue in the earlier format: `mcp-gateway.server.registered`
 * is `mcp_gateway.server_registered`, the type under which the gateway
 * delivers it to fundus-platform 0.2.
 */
export const manifest = defineManifest({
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
  // The console's areas (`module-mcp-gateway`); each `permission` only hides
  // the entry, the service enforces it.
  navigation: [
    { id: "overview", label: { en: "Overview", de: "Übersicht" }, path: "/", icon: "layout-dashboard" },
    { id: "catalog", label: { en: "Catalog", de: "Katalog" }, path: "/catalog", icon: "book-open" },
    {
      id: "connections",
      label: { en: "My connections", de: "Meine Verbindungen" },
      path: "/connections",
      icon: "plug",
    },
    {
      id: "servers",
      label: { en: "Servers", de: "Server" },
      path: "/servers",
      icon: "server",
      permission: "manage_servers",
    },
    {
      id: "approvals",
      label: { en: "Approvals", de: "Freigaben" },
      path: "/approvals",
      icon: "inbox",
      permission: "approve_servers",
    },
    {
      id: "virtual-servers",
      label: { en: "Virtual servers", de: "Virtuelle Server" },
      path: "/virtual-servers",
      icon: "layers",
      permission: "manage_servers",
    },
    {
      id: "access",
      label: { en: "Access", de: "Zugriff" },
      path: "/access",
      icon: "shield-check",
      permission: "manage_servers",
    },
    {
      id: "kill-switches",
      label: { en: "Kill switches", de: "Notabschaltungen" },
      path: "/kill-switches",
      icon: "zap",
      permission: "use_kill_switch",
    },
    {
      id: "audit",
      label: { en: "Audit", de: "Audit" },
      path: "/audit",
      icon: "scroll-text",
      permission: "read_audit",
    },
  ],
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
  slots: {
    offers: [
      {
        id: slots.serverDetailTabs,
        description: {
          en: "Extra tabs on the detail page of a server; props: the server's id.",
          de: "Zusätzliche Tabs auf der Detailseite eines Servers; Props: die ID des Servers.",
        },
      },
    ],
  },
});
