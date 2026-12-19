import type { Meta } from "@storybook/react-vite";
import { analyst, at, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `reidentificationRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Reidentification" } satisfies Meta;

export default meta;

/** A request to re-identify a caller. */
export const Reidentification = at({
  path: `/audit/reidentifications/${fixtureId("rid", 1)}`,
  permissions: analyst,
});

/** The test user's approved request, which they may reveal. */
export const Approved = at({
  path: `/audit/reidentifications/${fixtureId("rid", 2)}`,
  permissions: analyst,
});

/** An approved request whose time to reveal has passed. */
export const Expired = at({
  path: `/audit/reidentifications/${fixtureId("rid", 4)}`,
  permissions: analyst,
});
