import type { Meta } from "@storybook/react-vite";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { gatewayFixturesWithLargeToolList } from "../../test/fixtures/constants/gatewayFixturesWithLargeToolList.ts";
import { fakeGateway } from "../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `virtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Virtual server" } satisfies Meta;

export default meta;

/** The support desk: tools of a blocked server and a changed definition, and the grants on its tools. */
export const VirtualServer = at({ path: `/virtual-servers/${fixtureId("vsr", 1)}`, permissions: manager });

/** The engineering tools, whose tools are all available. */
export const Engineering = at({ path: `/virtual-servers/${fixtureId("vsr", 2)}`, permissions: manager });

/** Many tools, so the tool list is unusually large. */
export const LargeToolList = at(
  { path: `/virtual-servers/${fixtureId("vsr", 2)}`, permissions: manager },
  gatewayFixturesWithLargeToolList,
);

/** A virtual server that does not exist. */
export const Missing = at({ path: `/virtual-servers/${fixtureId("vsr", 99)}`, permissions: manager });

/** A fake gateway for `ToolsUnknown`. */
const toolsUnknownGateway = fakeGateway();

/** The engineering tools, while the definitions of the tools cannot be read. */
export const ToolsUnknown: typeof VirtualServer = {
  parameters: {
    route: { path: `/virtual-servers/${fixtureId("vsr", 2)}`, permissions: manager },
    mockApi: {
      handlers: {
        gateway: fetchHandlers((request) =>
          new URL(request.url).pathname.endsWith("/tools")
            ? Promise.resolve(new Response(null, { status: 503 }))
            : toolsUnknownGateway(request),
        ),
      },
    },
  },
};
