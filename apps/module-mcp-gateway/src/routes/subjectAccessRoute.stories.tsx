import type { Meta } from "@storybook/react-vite";
import { at, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `subjectAccessRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Subject access" } satisfies Meta;

export default meta;

/** What one person may call. */
export const SubjectAccess = at({
  path: `/access/subjects/user/${fixtureId("usr", 2)}`,
  permissions: securityLead,
});
