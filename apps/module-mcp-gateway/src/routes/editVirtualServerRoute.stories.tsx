import type { Meta } from "@storybook/react-vite";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `editVirtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Edit virtual server" } satisfies Meta;

export default meta;

/** A virtual server being edited. */
export const EditVirtualServer = at({
  path: `/virtual-servers/${fixtureId("vsr", 1)}/edit`,
  permissions: manager,
});
