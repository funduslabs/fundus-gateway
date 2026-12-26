import type { Meta } from "@storybook/react-vite";
import { fakeGateway } from "../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";
import {
  approver,
  at,
  inDemo,
  manager,
  routeMeta,
  type RouteStoryObj,
} from "../../test/fixtures/routeStories.tsx";

/** `serversRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Servers" } satisfies Meta;

export default meta;

/** The registered servers. */
export const Servers = at({ path: "/servers", permissions: manager });

/** The overview's link to what is blocked. */
export const BlockedServers = at({ path: "/servers?status=blocked", permissions: [...manager, ...approver] });

/** The servers in a demo: the explanation stands in place of the button that registers one. */
export const InDemo = at({ path: "/servers", permissions: manager, demoMode: inDemo });

/** The gateway of `NamesLate`. */
const gateway = fakeGateway();

/** The directory answers only once a module test sets `window.directoryAnswers`. */
export const NamesLate: RouteStoryObj = {
  parameters: {
    route: { path: "/servers", permissions: manager },
    mockApi: {
      handlers: {
        gateway: fetchHandlers(async (request) => {
          const isDirectory = new URL(request.url).pathname.startsWith("/api/platform/v1/organization/");
          while (isDirectory && Reflect.get(window, "directoryAnswers") !== true)
            await new Promise((resolve) => setTimeout(resolve, 50));
          return gateway(request);
        }),
      },
    },
  },
};
