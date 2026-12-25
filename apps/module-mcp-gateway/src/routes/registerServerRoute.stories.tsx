import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
import { failingPartnersModule } from "../../test/fixtures/constants/failingPartnersModule.ts";
import { partnersModule } from "../../test/fixtures/constants/partnersModule.ts";
import { approver, at, inDemo, manager, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fakeFailure } from "../../test/fixtures/services/fakeFailure.ts";
import { fakeGateway } from "../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";

/** `registerServerRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Register server" } satisfies Meta;

export default meta;

/** The fake gateway of `DemoModeUnknown`. */
const gateway = fakeGateway();

/** A gateway that refuses every registration, because the platform does not say whether this is a demo. */
const refusingRegistrations = async (request: Request): Promise<Response> =>
  request.method === "POST" && new URL(request.url).pathname.endsWith("/servers")
    ? fakeFailure(503, "demo_mode_unknown")
    : gateway(request);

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

/** The page in a demo, opened directly: the explanation stands in its place. */
export const InDemo = at({ path: "/servers/new", permissions: manager, demoMode: inDemo });

/** The same in German, on an installation without an address for questions. */
export const InDemoInGerman = at({
  path: "/servers/new",
  permissions: manager,
  language: "de",
  demoMode: { status: "active", offFeatures: inDemo.offFeatures },
});

/** The registration while the platform did not say whether the organisation is a demo: the service decides. */
export const DemoModeUnknown: typeof RegisterServer = {
  parameters: {
    route: { path: "/servers/new", permissions: manager, demoMode: { status: "unknown" } },
    mockApi: { handlers: { gateway: fetchHandlers(refusingRegistrations) } },
  },
};
