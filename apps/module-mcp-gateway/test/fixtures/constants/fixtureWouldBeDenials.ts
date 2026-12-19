import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { fixtureServers } from "./fixtureServers.ts";
import { fixtureTools as tools } from "./fixtureTools.ts";

const { confluence } = fixtureServers;

/** The would-be denials: Confluence is in observe mode with 37 of them. */
export const fixtureWouldBeDenials: GatewayFixtures["wouldBeDenials"] = {
  groupBy: "tool",
  calls: 37,
  people: 5,
  tools: 2,
  servers: 1,
  hasMoreGroups: false,
  groups: [
    {
      id: tools[3].id,
      calls: 30,
      people: 4,
      toolName: tools[3].name,
      firstCalledAt: "2026-11-27T09:00:00.000Z",
      lastCalledAt: "2026-12-02T16:00:00.000Z",
      serverId: confluence.id,
      toolId: tools[3].id,
    },
    {
      id: tools[4].id,
      calls: 7,
      people: 2,
      toolName: tools[4].name,
      firstCalledAt: "2026-11-28T09:00:00.000Z",
      lastCalledAt: "2026-12-01T12:00:00.000Z",
      serverId: confluence.id,
      toolId: tools[4].id,
    },
  ],
};
