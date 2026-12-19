import type { Meta } from "@storybook/react-vite";
import { at, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `serverAccessRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Server access" } satisfies Meta;

export default meta;

/** Who may call the tools of one server. */
export const ServerAccess = at({ path: `/access/servers/${fixtureId("srv", 1)}`, permissions: securityLead });
