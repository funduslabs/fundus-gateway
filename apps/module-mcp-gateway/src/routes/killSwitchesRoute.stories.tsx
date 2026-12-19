import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { viewDirectory } from "../constants/viewDirectory.ts";
import { at, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `killSwitchesRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Kill switches" } satisfies Meta;

export default meta;

/** The kill switches in effect. */
export const KillSwitches = at({
  path: "/kill-switches",
  permissions: [permissions.useKillSwitch, viewDirectory],
});
