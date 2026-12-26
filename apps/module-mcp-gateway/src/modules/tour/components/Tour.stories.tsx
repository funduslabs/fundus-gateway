import type { ITour } from "@fundusstack/mcp-gateway-sdk";
import type { ITourStep } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import {
  businessUser,
  inDemo,
  routeMeta,
  type RouteParameter,
  type RouteStoryObj,
  securityLead,
} from "../../../../test/fixtures/routeStories.tsx";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { tourFixtures } from "../../../../test/fixtures/constants/tourFixtures.ts";
import { fakeGateway } from "../../../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../../../test/fixtures/services/fetchHandlers.ts";
import type { GatewayFixtures } from "../../../../test/fixtures/interfaces/GatewayFixtures.ts";

/** The guided tour above the console's pages, in every state. */
const meta = { ...routeMeta, title: "Tour/Tour" } satisfies Meta;

export default meta;

/** The owner of a demo: every permission, inviting people included. */
const owner = [...securityLead, "platform.manage_users"];

/** Where the host opens the console to start the tour. */
const START = "?action=start-tour";

/** The console in a demo, as its owner unless `route` says otherwise. */
function inDemoAt(route: Partial<RouteParameter>, gateway: ReturnType<typeof fetchHandlers>): RouteStoryObj {
  const parameter = { path: "", permissions: owner, demoMode: inDemo, ...route };
  return { parameters: { route: parameter, mockApi: { handlers: { gateway } } } };
}

/**
 * A story of the tour in a demo. The module tests reach its gateway as
 * `window.tourGateway`, for a call that comes from another program.
 */
function tourAt(
  route: Partial<RouteParameter>,
  tour?: Omit<ITour, "id">,
  fixtures: GatewayFixtures = tourFixtures,
): RouteStoryObj {
  const gateway = fakeGateway(fixtures, tour === undefined ? {} : { tour });
  const gatewayHandlers = fetchHandlers((request) => {
    Reflect.set(window, "tourGateway", gateway);
    return gateway(request);
  });
  return inDemoAt(route, gatewayHandlers);
}

/** A tour that runs at a step of a focus. */
function running(focus: NonNullable<ITour["focus"]>, step: ITourStep): Omit<ITour, "id"> {
  return { status: "running", focus, step, call: "none" };
}

/** A story of the tour in which `failing` answers `503` until a module test sets `window.gatewayRecovered`. */
function recoveringAt(path: string, failing: string, tour: Omit<ITour, "id">): RouteStoryObj {
  const gateway = fakeGateway(tourFixtures, { tour });
  const handlers = fetchHandlers((request) =>
    new URL(request.url).pathname.endsWith(failing) && Reflect.get(window, "gatewayRecovered") !== true
      ? Promise.resolve(new Response(null, { status: 503 }))
      : gateway(request),
  );
  return inDemoAt({ path }, handlers);
}

/** The first card: what would you like to see? */
export const Start = tourAt({ path: START });

/** The first card in German. */
export const StartInGerman = tourAt({ path: START, language: "de" });

/** Somebody who may only use the catalog: their tour has the steps they may see. */
export const StartWithoutRights = tourAt({ path: START, permissions: businessUser });

/** Without the action of the host, nothing is shown to whoever never started it. */
export const NotAsked = tourAt({});

/** Somebody comes back to a tour they had left. */
export const Resume = tourAt(
  { path: START },
  { status: "left", focus: "security", step: "observed", call: "none" },
);

/** A finished tour starts from the beginning. */
export const StartAfterFinished = tourAt(
  { path: START },
  { status: "finished", focus: "general", step: "proof", call: "client" },
);

/** The first step of the general tour. */
export const Overview = tourAt({}, running("general", "overview"));

/** A step in German. */
export const StepInGerman = tourAt({ path: "/approvals", language: "de" }, running("general", "approvals"));

/** The step on another page than its own, after a reload. */
export const OnAnotherPage = tourAt({ path: "/settings" }, running("general", "overview"));

/** A server waits for the person's approval. */
export const Approvals = tourAt({ path: "/approvals" }, running("general", "approvals"));

/** Nothing waits for an approval any more. */
export const ApprovalsDecided = tourAt({ path: "/approvals" }, running("general", "approvals"), {
  ...tourFixtures,
  approvals: [],
});

/** A kill switch stops a tool. */
export const Stopped = tourAt({ path: "/kill-switches" }, running("general", "stopped"));

/** Every kill switch was lifted. */
export const NothingStopped = tourAt({ path: "/kill-switches" }, running("general", "stopped"), {
  ...tourFixtures,
  killSwitches: [],
});

/** The servers. */
export const Servers = tourAt({ path: "/servers" }, running("architecture", "servers"));

/** The virtual servers. */
export const Bundles = tourAt({ path: "/virtual-servers" }, running("architecture", "bundles"));

/** Who may use what. */
export const Access = tourAt({ path: "/access" }, running("architecture", "access"));

/** A blocked server. */
export const Blocked = tourAt({ path: "/servers?status=blocked" }, running("security", "blocked"));

/** No server is blocked any more. */
export const NothingBlocked = tourAt(
  { path: "/servers?status=blocked" },
  running("security", "blocked"),
  emptyGatewayFixtures,
);

/** A server in observe mode. */
export const Observed = tourAt({ path: "/access" }, running("security", "observed"));

/** No server is in observe mode any more. */
export const NothingObserved = tourAt(
  { path: "/access" },
  running("security", "observed"),
  emptyGatewayFixtures,
);

/** The audit log and its pseudonyms. */
export const Pseudonyms = tourAt({ path: "/audit" }, running("compliance", "pseudonyms"));

/** The refused calls. */
export const Denied = tourAt({ path: "/audit?decision=denied" }, running("compliance", "denied"));

/** A re-identification waits for a second person. */
export const Reidentifications = tourAt(
  { path: "/audit/reidentifications" },
  running("compliance", "reidentifications"),
);

/** No re-identification waits any more. */
export const ReidentificationsDecided = tourAt(
  { path: "/audit/reidentifications" },
  running("compliance", "reidentifications"),
  { ...tourFixtures, reidentifications: [] },
);

/** The person's own call, with a client or from the browser. */
export const Call = tourAt({ path: "/catalog" }, running("general", "call"));

/** The own call, stopped by a kill switch on the person. */
export const CallRefused = tourAt({ path: "/catalog" }, running("general", "call"), {
  ...tourFixtures,
  killSwitches: tourFixtures.killSwitches.map((killSwitch) =>
    killSwitch.scope === "person"
      ? { ...killSwitch, status: "active", releaseReason: null, releasedAt: null, releasedBy: null }
      : killSwitch,
  ),
});

/** The example of the own call is gone. */
export const CallWithoutExample = tourAt({ path: "/catalog" }, running("general", "call"), {
  ...tourFixtures,
  catalog: [],
});

/** The catalog cannot be read until a module test sets `window.gatewayRecovered`. */
export const CallUnavailable = recoveringAt(
  "/settings",
  "/catalog/virtual-servers",
  running("general", "call"),
);

/** The own call in the audit log. */
export const Proof = tourAt({ path: "/audit" }, { ...running("general", "proof"), call: "browser" });

/** The last step without an own call. */
export const ProofWithoutCall = tourAt({ path: "/audit" }, running("general", "proof"));

/** The tour cannot be read or stored until a module test sets `window.gatewayRecovered`. */
export const GatewayDown = recoveringAt(START, "/me/tour", running("general", "overview"));
