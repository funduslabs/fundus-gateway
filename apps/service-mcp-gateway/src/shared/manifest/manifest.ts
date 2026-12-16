import {
  eventPrefix,
  eventTypes,
  manifest as earlierManifest,
  schemaFragment,
  slug,
} from "@fundusstack/mcp-gateway-contracts";
import type { z } from "zod";
import type { manifestSchema } from "./manifestSchema.ts";

/**
 * The gateway's manifest, served at `/.well-known/fundus-manifest`: slug,
 * names, the platform versions it works with, the tenant-wide permissions
 * besides `mcp-gateway.use`, the SpiceDB schema fragment, the events that
 * are notifications and the OAuth protected resources below
 * `/api/mcp-gateway`. Texts and the console's navigation are those of the
 * earlier manifest of the contracts package, which `/fundus-manifest.json`
 * serves until the platform no longer reads it (FUN-130 part B).
 *
 * `version`, `module`, `navigation` and `slots` stay until the host loads
 * the module configuration (FUN-180); `events` stays until the gateway
 * sends `<slug>.<resource>.<event>` types (FUN-229), so that the
 * notifications can name the types the gateway sends today.
 */
export const manifest: z.input<typeof manifestSchema> = {
  slug,
  name: earlierManifest.name,
  description: earlierManifest.description,
  requiredPlatformVersion: earlierManifest.requiredPlatformVersion,
  permissions: earlierManifest.permissions.map((permission) => ({
    name: permission.name,
    title: permission.label,
    description: permission.description,
  })),
  schema: schemaFragment,
  notifications: [
    {
      event: `${eventPrefix}.server_registered`,
      title: { en: "MCP server waits for approval", de: "MCP-Server wartet auf Freigabe" },
      body: {
        en: "A new MCP server was registered. Agents can use it once it is approved.",
        de: "Ein neuer MCP-Server wurde registriert. Agenten können ihn nutzen, sobald er freigegeben ist.",
      },
    },
    {
      event: `${eventPrefix}.tool_definition_changed`,
      title: { en: "Tool definition changed", de: "Tool-Definition geändert" },
      body: {
        en: "A tool of an MCP server changed its definition. Check the change and approve it again.",
        de: "Ein Tool eines MCP-Servers hat seine Definition geändert. Prüfen Sie die Änderung und geben Sie sie erneut frei.",
      },
    },
    {
      event: `${eventPrefix}.prompt_definition_changed`,
      title: { en: "Prompt definition changed", de: "Prompt-Definition geändert" },
      body: {
        en: "A prompt of an MCP server changed its definition. Check the change and approve it again.",
        de: "Ein Prompt eines MCP-Servers hat seine Definition geändert. Prüfen Sie die Änderung und geben Sie sie erneut frei.",
      },
    },
    {
      event: `${eventPrefix}.kill_switch_triggered`,
      title: { en: "Kill switch triggered", de: "Notabschaltung ausgelöst" },
      body: {
        en: "A kill switch stopped access through the MCP gateway until it is released.",
        de: "Eine Notabschaltung hat den Zugriff über das MCP-Gateway gestoppt, bis sie aufgehoben wird.",
      },
    },
    {
      event: `${eventPrefix}.reidentification_requested`,
      title: { en: "Re-identification requested", de: "Re-Identifizierung beantragt" },
      body: {
        en: "Someone asked to re-identify a pseudonym in the MCP audit log. A second person has to approve it.",
        de: "Jemand möchte ein Pseudonym im MCP-Audit-Log re-identifizieren. Eine zweite Person muss das genehmigen.",
      },
    },
  ],
  oauthResources: ["/v1/mcp/{virtualServer}"],
  version: earlierManifest.version,
  module: { entry: "/mf-manifest.json" },
  navigation: earlierManifest.navigation,
  slots: { offers: earlierManifest.slots.offers },
  events: eventTypes,
};
