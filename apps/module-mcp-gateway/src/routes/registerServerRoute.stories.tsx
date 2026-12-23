import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
import { failingPartnersModule } from "../../test/fixtures/constants/failingPartnersModule.ts";
import { partnersModule } from "../../test/fixtures/constants/partnersModule.ts";
import { approver, at, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `registerServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Register server" } satisfies Meta;

export default meta;

/** The registration of a server. */
export const RegisterServer = at({ path: "/servers/new", permissions: manager });

/** The registration while another module offers addresses for the MCP URL. */
export const WithUrlSource = at({ path: "/servers/new", permissions: manager, modules: [partnersModule] });

/** The registration while the addresses of the other module cannot be loaded: the URL is entered. */
export const UrlSourceFails = at({
  path: "/servers/new",
  permissions: manager,
  modules: [failingPartnersModule],
});

/** The registration by someone who may approve too: the service approves it at once. */
export const RegistrantMayApprove = at(
  { path: "/servers/new", permissions: [...manager, ...approver] },
  undefined,
  { registrantMayApprove: true },
);

/** The same person while the organisation asks for a second person: the server waits. */
export const RegistrantNeedsSecondPerson = at(
  { path: "/servers/new", permissions: [...manager, ...approver] },
  { ...gatewayFixtures, settings: { isSecondApproverRequired: true, serverApprovers: "several" } },
  { registrantMayApprove: true },
);
