import type { Meta } from "@storybook/react-vite";
import { analyst, at, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `auditRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Audit" } satisfies Meta;

export default meta;

/** The audit log. */
export const Audit = at({ path: "/audit", permissions: analyst });

/** The overview's link to the blocked calls. */
export const DeniedCalls = at({ path: "/audit?decision=denied", permissions: analyst });
