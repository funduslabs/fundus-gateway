import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
import { at, businessUser, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `catalogRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Catalog" } satisfies Meta;

export default meta;

/** The catalog of a person with `mcp-gateway.use` only. */
export const Catalog = at({ path: "/catalog", permissions: businessUser });

/** The same before they connected any account. */
export const WithoutConnections = at(
  { path: "/catalog", permissions: businessUser },
  { ...gatewayFixtures, connections: [] },
);

/** A catalog whose only virtual server offers the person nothing usable. */
export const NothingUsable = at(
  { path: "/catalog", permissions: businessUser },
  { ...gatewayFixtures, catalog: gatewayFixtures.catalog.filter((entry) => entry.slug === "engineering") },
);

/** One virtual server per page, so the first page holds nothing usable. */
export const OnePerPage = at({ path: "/catalog", permissions: businessUser }, gatewayFixtures, {
  catalogPageSize: 1,
});
