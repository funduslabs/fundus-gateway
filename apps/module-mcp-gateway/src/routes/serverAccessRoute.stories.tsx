import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { at, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `serverAccessRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Server access" } satisfies Meta;

export default meta;

/** Who may call the tools of one server. */
export const ServerAccess = at({ path: `/access/servers/${fixtureId("srv", 1)}`, permissions: securityLead });

/** Confluence, in observe mode. */
export const Observed = at({ path: `/access/servers/${fixtureId("srv", 2)}`, permissions: securityLead });

/** Confluence for a manager, who may neither switch observe mode nor stop. */
export const ObservedForManager = at({
  path: `/access/servers/${fixtureId("srv", 2)}`,
  permissions: [PERMISSIONS.manageServers],
});
