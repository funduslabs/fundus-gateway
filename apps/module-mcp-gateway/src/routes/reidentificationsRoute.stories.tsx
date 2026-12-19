import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { analyst, at, dataProtection, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `reidentificationsRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Reidentifications" } satisfies Meta;

export default meta;

/** The requests to re-identify a caller. */
export const Reidentifications = at({ path: "/audit/reidentifications", permissions: analyst });

/** The inbox of a second person, who decides the requests of others. */
export const SecondPerson = at({
  path: "/audit/reidentifications",
  permissions: dataProtection,
  principal: fixtureId("usr", 2),
});

/** Someone who only reads the log, and may not open the requests. */
export const Auditor = at({ path: "/audit/reidentifications", permissions: [PERMISSIONS.readAudit] });
