import type { Meta } from "@storybook/react-vite";
import { at, businessUser, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `catalogVirtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Catalog virtual server" } satisfies Meta;

export default meta;

/** A virtual server of the catalog, with its client setup. */
export const CatalogVirtualServer = at({
  path: `/catalog/${fixtureId("vsr", 1)}`,
  permissions: businessUser,
});
