import type { Meta } from "@storybook/react-vite";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `virtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Virtual server" } satisfies Meta;

export default meta;

/** A virtual server with its tools and permissions. */
export const VirtualServer = at({ path: `/virtual-servers/${fixtureId("vsr", 1)}`, permissions: manager });
