import { schemaFragment } from "@fundusstack/mcp-gateway-authz";
import { slug } from "@fundusstack/mcp-gateway-contracts";
import type { z } from "zod";
import { earlierManifest } from "./earlierManifest.ts";
import type { manifestSchema } from "./manifestSchema.ts";

/**
 * The gateway's manifest, served at `/.well-known/fundus-manifest`: slug,
 * names, the platform versions it works with, the tenant-wide permissions
 * besides `mcp-gateway.use`, the SpiceDB schema fragment, the events that
 * are notifications (`mcp-gateway.<resource>.<event>`, the types the
 * gateway sends) and the OAuth protected resources below
 * `/api/mcp-gateway`. Texts are those of the earlier manifest
 * (`earlierManifest`), which `/fundus-manifest.json` serves until the
 * platform no longer reads it (FUN-130 part B). The console's pages,
 * navigation and extension points are its module configuration
 * (`module-mcp-gateway`), which the platform loads from the module's files.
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
