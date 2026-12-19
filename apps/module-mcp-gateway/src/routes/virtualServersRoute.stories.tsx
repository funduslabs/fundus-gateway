import type { Meta } from "@storybook/react-vite";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `virtualServersRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Virtual servers" } satisfies Meta;

export default meta;

/** The virtual servers. */
export const VirtualServers = at({ path: "/virtual-servers", permissions: manager });
