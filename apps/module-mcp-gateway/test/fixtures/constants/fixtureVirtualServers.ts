import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { FixtureTool } from "../interfaces/FixtureTool.ts";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureCreatedAt as createdAt } from "./fixtureCreatedAt.ts";
import { fixtureTools as tools } from "./fixtureTools.ts";

/** The selection entry of a tool in a virtual server. */
function selected(selectedTool: FixtureTool, isAvailable: boolean): IVirtualServer["tools"][number] {
  return {
    toolId: selectedTool.id,
    serverId: selectedTool.serverId,
    name: selectedTool.name,
    exposedName: selectedTool.exposedName,
    isAvailable,
  };
}

/**
 * Two virtual servers: "Support desk", which still selects a tool of the
 * blocked CRM and the changed `update_page`, and "Engineering".
 */
export const fixtureVirtualServers: IVirtualServer[] = [
  {
    id: fixtureId("vsr", 1),
    name: "Support desk",
    slug: "support-desk",
    description: "Issues, pages and customer records for the support team.",
    tools: [
      selected(tools[0], true),
      selected(tools[1], true),
      selected(tools[3], true),
      selected(tools[5], false),
      selected(tools[7], true),
    ],
    createdAt,
    updatedAt: "2026-11-20T14:30:00.000Z",
  },
  {
    id: fixtureId("vsr", 2),
    name: "Engineering",
    slug: "engineering",
    description: "",
    tools: [selected(tools[2], true)],
    createdAt,
    updatedAt: "2026-11-25T08:15:00.000Z",
  },
];
