import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureTools } from "./fixtureTools.ts";
import { gatewayFixtures } from "./gatewayFixtures.ts";

/**
 * 250 more tools of Jira, more than a page of the API holds; the last one
 * by name, on the second page, has the longest description.
 */
const manyTools = Array.from({ length: 250 }, (_, index) => {
  const name = `report_${String(index + 1).padStart(3, "0")}`;
  return {
    ...fixtureTools[0],
    id: fixtureId("tol", 100 + index),
    name,
    exposedName: `jira__${name}`,
    description: "Create a report. ".repeat(index === 249 ? 20 : 5).trim(),
  };
});

/** The same tenant, whose "Engineering" selects the 250 more tools: an unusually large tool list. */
export const gatewayFixturesWithLargeToolList: GatewayFixtures = {
  ...gatewayFixtures,
  tools: [...fixtureTools, ...manyTools],
  virtualServers: gatewayFixtures.virtualServers.map((virtualServer) =>
    virtualServer.id === fixtureId("vsr", 2)
      ? {
          ...virtualServer,
          tools: manyTools.map(({ id, serverId, name, exposedName }) => ({
            toolId: id,
            serverId,
            name,
            exposedName,
            isAvailable: true,
          })),
        }
      : virtualServer,
  ),
};
