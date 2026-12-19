import type { Meta } from "@storybook/react-vite";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `newVirtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/New virtual server" } satisfies Meta;

export default meta;

/** A new virtual server. */
export const NewVirtualServer = at({ path: "/virtual-servers/new", permissions: manager });
