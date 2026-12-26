import type { Meta } from "@storybook/react-vite";
import { approver, at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `approvalsRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Approvals" } satisfies Meta;

export default meta;

/** The approval requests. */
export const Approvals = at({ path: "/approvals", permissions: approver });

/** A manager who may not approve: the area is closed to them. */
export const ForManager = at({ path: "/approvals", permissions: manager });

/** The approval requests in German, the gateway's own reasons included. */
export const German = at({ path: "/approvals", permissions: approver, language: "de" });
