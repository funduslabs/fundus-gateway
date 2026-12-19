import type { Meta } from "@storybook/react-vite";
import { analyst, at, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `reidentificationsRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Reidentifications" } satisfies Meta;

export default meta;

/** The requests to re-identify a caller. */
export const Reidentifications = at({ path: "/audit/reidentifications", permissions: analyst });
