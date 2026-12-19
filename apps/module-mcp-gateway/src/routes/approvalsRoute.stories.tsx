import type { Meta } from "@storybook/react-vite";
import { approver, at, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `approvalsRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Approvals" } satisfies Meta;

export default meta;

/** The approval requests. */
export const Approvals = at({ path: "/approvals", permissions: approver });
