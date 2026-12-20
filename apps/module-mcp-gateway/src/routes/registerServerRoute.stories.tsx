import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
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

/** The registration on an installation without a secret provider: no secret reference is offered. */
export const WithoutSecretProvider = at(
  { path: "/servers/new", permissions: manager },
  {
    ...gatewayFixtures,
    credentialModes: gatewayFixtures.credentialModes.filter((mode) => mode.id !== "secret_reference"),
  },
);
