import type { Meta } from "@storybook/react-vite";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `registerServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Register server" } satisfies Meta;

export default meta;

/** The registration of a server. */
export const RegisterServer = at({ path: "/servers/new", permissions: manager });
