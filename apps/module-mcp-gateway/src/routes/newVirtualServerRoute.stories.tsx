import type { Meta } from "@storybook/react-vite";
import { at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fakeGateway } from "../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";

/** `newVirtualServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/New virtual server" } satisfies Meta;

export default meta;

/** A new virtual server. */
export const NewVirtualServer = at({ path: "/virtual-servers/new", permissions: manager });

/** A fake gateway for `JiraBlockedMeanwhile`. */
const blockingGateway = fakeGateway();

/** A new virtual server, while Jira is blocked once a module test sets `window.jiraBlocked`. */
export const JiraBlockedMeanwhile: typeof NewVirtualServer = {
  parameters: {
    route: { path: "/virtual-servers/new", permissions: manager },
    mockApi: {
      handlers: {
        gateway: fetchHandlers(async (request) => {
          const answer = await blockingGateway(request);
          if (
            Reflect.get(window, "jiraBlocked") !== true ||
            !new URL(request.url).pathname.endsWith("/v1/servers")
          )
            return answer;
          const body = (await answer.json()) as {
            data: { attributes: { prefix: string; status: string } }[];
          };
          for (const server of body.data)
            if (server.attributes.prefix === "jira") server.attributes.status = "blocked";
          return Response.json(body);
        }),
      },
    },
  },
};

/** A fake gateway for `LostAnswer`. */
const losingGateway = fakeGateway();

/** The creates the console sent to `losingGateway`. */
let creates = 0;

/** A new virtual server whose first create is stored, but whose answer never arrives. */
export const LostAnswer: typeof NewVirtualServer = {
  parameters: {
    route: { path: "/virtual-servers/new", permissions: manager },
    mockApi: {
      handlers: {
        gateway: fetchHandlers(async (request) => {
          const answer = await losingGateway(request);
          if (request.method === "POST" && (creates += 1) === 1) return new Response(null, { status: 503 });
          return answer;
        }),
      },
    },
  },
};
