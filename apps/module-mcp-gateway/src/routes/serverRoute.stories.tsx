import type { Meta } from "@storybook/react-vite";
import { approver, at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `serverRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Server" } satisfies Meta;

export default meta;

/** A server that waits for its approval, for a manager who also approves. */
export const Server = at({ path: `/servers/${fixtureId("srv", 2)}`, permissions: [...manager, ...approver] });
