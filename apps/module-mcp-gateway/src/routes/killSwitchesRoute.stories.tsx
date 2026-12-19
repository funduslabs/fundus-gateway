import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../constants/VIEW_DIRECTORY.ts";
import { at, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `killSwitchesRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Kill switches" } satisfies Meta;

export default meta;

/** The kill switches in effect. */
export const KillSwitches = at({
  path: "/kill-switches",
  permissions: [PERMISSIONS.useKillSwitch, VIEW_DIRECTORY],
});
