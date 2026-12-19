import type { Meta } from "@storybook/react-vite";
import { approver, at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `serversRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Servers" } satisfies Meta;

export default meta;

/** The registered servers. */
export const Servers = at({ path: "/servers", permissions: manager });

/** The overview's link to what is blocked. */
export const BlockedServers = at({ path: "/servers?status=blocked", permissions: [...manager, ...approver] });
