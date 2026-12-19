import type { Meta } from "@storybook/react-vite";
import { at, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";

/** `overviewRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Overview" } satisfies Meta;

export default meta;

/** A security lead's overview: every card. */
export const Overview = at({ path: "", permissions: securityLead });
