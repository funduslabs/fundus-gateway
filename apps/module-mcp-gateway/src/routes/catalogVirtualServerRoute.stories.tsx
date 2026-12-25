import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
import { at, businessUser, inDemo, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fakeFailure } from "../../test/fixtures/services/fakeFailure.ts";
import { fakeGateway } from "../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `catalogVirtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Catalog virtual server" } satisfies Meta;

export default meta;

/** Support desk's path in the console. */
const supportDesk = `/catalog/${fixtureId("vsr", 1)}`;

/** A virtual server of the catalog, with its client setup. */
export const CatalogVirtualServer = at({ path: supportDesk, permissions: businessUser });

/** In German, with one description the server gave in English only. */
export const German = at(
  { path: supportDesk, permissions: businessUser, language: "de" },
  {
    ...gatewayFixtures,
    catalog: gatewayFixtures.catalog.map((entry) => ({
      ...entry,
      tools: entry.tools.map((tool) =>
        tool.name === "get_issue" ? { ...tool, description: { ...tool.description, de: "" } } : tool,
      ),
    })),
  },
);

/** A fake gateway without connections that cannot store any. */
const withoutConnections = fakeGateway({ ...gatewayFixtures, connections: [] });

/** A gateway that cannot store connections yet. */
export const ConnectionsUnavailable: typeof CatalogVirtualServer = {
  parameters: {
    route: { path: supportDesk, permissions: businessUser },
    mockApi: {
      handlers: {
        gateway: fetchHandlers((request) =>
          new URL(request.url).pathname.endsWith("/connection-authorizations")
            ? Promise.resolve(fakeFailure(409, "connections_unavailable"))
            : withoutConnections(request),
        ),
      },
    },
  },
};

/** A virtual server that is not in the catalog. */
export const NotInCatalog = at({ path: `/catalog/${fixtureId("vsr", 9)}`, permissions: businessUser });

/** The virtual server in a demo: the explanation stands in place of connecting an account. */
export const InDemo = at(
  { path: supportDesk, permissions: businessUser, demoMode: inDemo },
  { ...gatewayFixtures, connections: [] },
);
