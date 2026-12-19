import type { Meta } from "@storybook/react-vite";
import { at, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";

/** `accessRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Access" } satisfies Meta;

export default meta;

/** Who may call which server. */
export const Access = at({ path: "/access", permissions: securityLead });
