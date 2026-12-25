import type { Meta } from "@storybook/react-vite";
import { approver, at, inDemo, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `serversRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Servers" } satisfies Meta;

export default meta;

/** The registered servers. */
export const Servers = at({ path: "/servers", permissions: manager });

/** The overview's link to what is blocked. */
export const BlockedServers = at({ path: "/servers?status=blocked", permissions: [...manager, ...approver] });

/** The servers in a demo: the explanation stands in place of the button that registers one. */
export const InDemo = at({ path: "/servers", permissions: manager, demoMode: inDemo });
