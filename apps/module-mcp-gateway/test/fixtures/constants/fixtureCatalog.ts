import type { ICatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { FixtureTool } from "../interfaces/FixtureTool.ts";
import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureTools as tools } from "./fixtureTools.ts";

/** A tool of the catalog as the session sees it; usable unless `reason` says why not. */
function catalogTool(
  of: FixtureTool,
  serverName: string,
  description: { readonly en: string; readonly de: string },
  options: {
    readonly reason?: ICatalogVirtualServer["tools"][number]["reason"];
    readonly connection?: ICatalogVirtualServer["tools"][number]["connection"];
  } = {},
): ICatalogVirtualServer["tools"][number] {
  const reason = options.reason ?? null;
  return {
    toolId: of.id,
    exposedName: of.exposedName,
    name: of.name,
    title: null,
    description,
    descriptionSource: description.en === description.de ? "server" : "template",
    serverId: of.serverId,
    serverName,
    isUsable: reason === null,
    reason,
    connection: options.connection ?? "not_required",
  };
}

/**
 * The catalog of the session, a person without administrative rights: the
 * Jira tools of "Support desk" need their own Jira account, which is not
 * connected yet, and `create_issue` is stopped; a Confluence tool is not
 * granted and one awaits approval of its changed definition.
 */
export const fixtureCatalog: GatewayFixtures["catalog"] = [
  {
    id: fixtureId("vsr", 2),
    name: "Engineering",
    slug: "engineering",
    description: "",
    mcpPath: "/api/mcp-gateway/v1/mcp/engineering",
    tools: [
      catalogTool(
        tools[2],
        "Jira",
        { en: "Create an issue in a project.", de: "Einen Vorgang in einem Projekt anlegen." },
        { reason: "unavailable", connection: "missing" },
      ),
    ],
  },
  {
    id: fixtureId("vsr", 1),
    name: "Support desk",
    slug: "support-desk",
    description: "Issues, pages and customer records for the support team.",
    mcpPath: "/api/mcp-gateway/v1/mcp/support-desk",
    tools: [
      catalogTool(
        tools[3],
        "Confluence",
        { en: "Search pages by text.", de: "Search pages by text." },
        {
          reason: "permission_missing",
        },
      ),
      catalogTool(
        tools[7],
        "Confluence",
        { en: "Change a page.", de: "Change a page." },
        {
          reason: "awaiting_approval",
        },
      ),
      catalogTool(
        tools[1],
        "Jira",
        { en: "Read one issue with its comments.", de: "Einen Vorgang mit seinen Kommentaren lesen." },
        { connection: "missing" },
      ),
      catalogTool(
        tools[0],
        "Jira",
        { en: "Search issues with JQL.", de: "Vorgänge mit JQL suchen." },
        { connection: "missing" },
      ),
    ],
  },
];
