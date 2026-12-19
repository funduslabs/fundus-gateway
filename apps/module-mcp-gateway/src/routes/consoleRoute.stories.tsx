import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { at, businessUser, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";

/** `consoleRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Console" } satisfies Meta;

export default meta;

/** The overview in German, with the texts the layout loads lazily. */
export const German = at({ path: "", permissions: securityLead, language: "de" });

/** A person with `mcp-gateway.use` only: no area that needs another permission opens. */
export const BusinessUser = at({ path: "", permissions: businessUser });

/** Manages servers, nothing else. */
export const ServerManager = at({ path: "", permissions: [permissions.manageServers] });

/** Decides approvals, nothing else. */
export const Approver = at({ path: "", permissions: [permissions.approveServers] });

/** Uses the kill switches, nothing else. */
export const KillSwitchUser = at({ path: "", permissions: [permissions.useKillSwitch] });

/** Reads the audit log, nothing else. */
export const AuditReader = at({ path: "", permissions: [permissions.readAudit] });

/** Reads the audit log and decides re-identifications. */
export const Reidentifier = at({
  path: "",
  permissions: [permissions.readAudit, permissions.reidentifyAudit],
});

/** An approver's overview while the gateway cannot be reached: every request answers 503. */
export const Unreachable: typeof German = {
  parameters: {
    route: { path: "", permissions: [permissions.approveServers] },
    mockApi: {
      handlers: {
        gateway: fetchHandlers(() => Promise.resolve(new Response(null, { status: 503 }))),
      },
    },
  },
};
