import type { Meta } from "@storybook/react-vite";
import { approver, at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `registerServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Register server" } satisfies Meta;

export default meta;

/** The registration of a server. */
export const RegisterServer = at({ path: "/servers/new", permissions: manager });

/** The registration by someone who may approve too: the service approves it at once. */
export const RegistrantMayApprove = at(
  { path: "/servers/new", permissions: [...manager, ...approver] },
  undefined,
  { registrantMayApprove: true },
);
