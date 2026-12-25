import type { Meta } from "@storybook/react-vite";
import { at, businessUser, inDemo, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `connectionsRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Connections" } satisfies Meta;

export default meta;

/** The person's connections. */
export const Connections = at({ path: "/connections", permissions: businessUser });

/** Back from the target system with the Jira account connected. */
export const ConnectionConnected = at({
  path: `/connections?connected=${fixtureId("srv", 1)}`,
  permissions: businessUser,
});

/** The connections in a demo, opened from a refused call: they stay, and no account is connected. */
export const InDemo = at({
  path: `/connections?server=${fixtureId("srv", 1)}`,
  permissions: businessUser,
  demoMode: inDemo,
});
