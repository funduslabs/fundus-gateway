import type { IPermission } from "@fundusstack/mcp-gateway-sdk";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureCreatedAt as createdAt } from "./fixtureCreatedAt.ts";
import { fixtureServers } from "./fixtureServers.ts";
import { fixtureTools as tools } from "./fixtureTools.ts";

const { jira, confluence } = fixtureServers;

/** A grant with the attributes the gateway answers. */
function grant(
  number: number,
  subject: IPermission["subject"],
  on: { readonly serverId: string; readonly toolId: string | null },
  access: IPermission["access"] = "tools",
): IPermission {
  return { id: fixtureId("pgr", number), access, subject, status: "active", createdAt, ...on };
}

/** The grants: the platform team may call Jira's tools, and Ben one Confluence tool. */
export const fixturePermissions: IPermission[] = [
  grant(
    1,
    { type: "team", id: fixtureId("tea", 1), shouldIncludeSubteams: false },
    { serverId: jira.id, toolId: null },
  ),
  grant(
    2,
    { type: "user", id: fixtureId("usr", 2), shouldIncludeSubteams: false },
    {
      serverId: confluence.id,
      toolId: tools[4].id,
    },
  ),
];
