import type { Meta } from "@storybook/react-vite";
import { approver, at, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `approvalRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Approval" } satisfies Meta;

export default meta;

/** An approval request to decide. */
export const Approval = at({ path: `/approvals/${fixtureId("apv", 1)}`, permissions: approver });
