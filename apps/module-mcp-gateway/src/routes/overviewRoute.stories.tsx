import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { at, businessUser, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";
import { fakeGateway } from "../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";
import { VIEW_DIRECTORY } from "../constants/VIEW_DIRECTORY.ts";

/** `overviewRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Overview" } satisfies Meta;

export default meta;

/** A security lead's overview: every card. */
export const Overview = at({ path: "", permissions: securityLead });

/** In German. */
export const German = at({ path: "", permissions: securityLead, language: "de" });

/** The last 24 hours instead of the default 7 days. */
export const LastDay = at({ path: "?period=24h", permissions: securityLead });

/** Reads the audit log only, without the directory's or the servers' names. */
export const AuditReader = at({ path: "", permissions: [PERMISSIONS.readAudit] });

/** Reads the audit log and decides re-identifications. */
export const AuditReaderReidentifying = at({
  path: "",
  permissions: [PERMISSIONS.readAudit, PERMISSIONS.reidentifyAudit, VIEW_DIRECTORY],
});

/** Decides re-identifications but may not read the audit log: no card. */
export const ReidentifyingOnly = at({ path: "", permissions: [PERMISSIONS.reidentifyAudit] });

/** Decides approvals and blocks servers, nothing else. */
export const Approver = at({ path: "", permissions: [PERMISSIONS.approveServers] });

/** Uses the kill switches, nothing else. */
export const KillSwitchUser = at({ path: "", permissions: [PERMISSIONS.useKillSwitch] });

/** Manages servers, nothing else. */
export const ServerManager = at({ path: "", permissions: [PERMISSIONS.manageServers] });

/** A person without a question to answer: the way to the catalog. */
export const NoQuestions = at({ path: "", permissions: businessUser });

/** A fake gateway for `ApproverWithoutRequests`. */
const approverGateway = fakeGateway();

/** An approver with no approval request waiting, and an answer without re-identifications. */
export const ApproverWithoutRequests: typeof Overview = {
  parameters: {
    route: { path: "", permissions: [PERMISSIONS.approveServers] },
    mockApi: {
      handlers: {
        gateway: fetchHandlers((request) =>
          new URL(request.url).pathname.endsWith("/overview/pending")
            ? Promise.resolve(
                Response.json({
                  data: {
                    type: "pending-overviews",
                    id: "ten_test",
                    attributes: {
                      approvals: {
                        servers: { count: 0, oldestCreatedAt: null },
                        tools: { count: 0, oldestCreatedAt: null },
                      },
                      reidentifications: null,
                    },
                  },
                }),
              )
            : approverGateway(request),
        ),
      },
    },
  },
};

/** A fake gateway for `GatewayDown`. */
const recoveringGateway = fakeGateway();

/**
 * A gateway that answers 503 until a module test sets `window.gatewayRecovered`,
 * seen by someone who uses the kill switches.
 */
export const GatewayDown: typeof Overview = {
  parameters: {
    route: { path: "", permissions: [PERMISSIONS.useKillSwitch] },
    mockApi: {
      handlers: {
        gateway: fetchHandlers((request) =>
          Reflect.get(window, "gatewayRecovered") === true
            ? recoveringGateway(request)
            : Promise.resolve(new Response(null, { status: 503 })),
        ),
      },
    },
  },
};

/** A period the overview does not offer: it counts the default 7 days. */
export const UnknownPeriod = at({ path: "?period=1y", permissions: securityLead });
