import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `editVirtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Edit virtual server" } satisfies Meta;

export default meta;

/** A virtual server being edited. */
export const EditVirtualServer = at({
  path: `/virtual-servers/${fixtureId("vsr", 1)}/edit`,
  permissions: manager,
});

/** The engineering tools, holding a tool of a removed Jira server whose successor has the same prefix. */
export const RemovedTool = at(
  { path: `/virtual-servers/${fixtureId("vsr", 2)}/edit`, permissions: manager },
  {
    ...gatewayFixtures,
    virtualServers: [
      {
        ...gatewayFixtures.virtualServers[1]!,
        tools: [
          {
            toolId: fixtureId("tol", 90),
            serverId: fixtureId("srv", 90),
            name: "search_issues",
            exposedName: "jira__search_issues",
            isAvailable: false,
          },
        ],
      },
    ],
  },
);
