import { permissions } from "@funduslabs/mcp-gateway-contracts";

/** The question cards of the overview, in page order. */
const overviewCards = ["denied", "usage", "pending", "wouldBeDenied", "stopped"] as const;

export type OverviewCard = (typeof overviewCards)[number];

/**
 * The cards a viewer may see, by the permissions the gateway checks for
 * their data (ADR 0031 §1): the audit log's answers need
 * `mcp_gateway.read_audit`; what waits needs a permission to decide
 * approvals or re-identifications; what is stopped one that reads kill
 * switches or blocked servers. This only hides: the service enforces.
 */
export function visibleOverviewCards(granted: Pick<ReadonlySet<string>, "has">): readonly OverviewCard[] {
  const readAudit = granted.has(permissions.readAudit);
  const visible: Record<OverviewCard, boolean> = {
    denied: readAudit,
    usage: readAudit,
    pending:
      granted.has(permissions.approveServers) || (readAudit && granted.has(permissions.reidentifyAudit)),
    wouldBeDenied: readAudit,
    stopped: [permissions.useKillSwitch, permissions.manageServers, permissions.approveServers].some(
      (permission) => granted.has(permission),
    ),
  };
  return overviewCards.filter((card) => visible[card]);
}

/**
 * Whose names an answer may show the viewer, by their current permissions
 * (ADR 0031 §1): servers and tools to who may read servers, virtual servers
 * to who manages them. Applied when rendering too, so an answer cached
 * before a role changed shows ids, as the gateway would now answer.
 */
export function overviewNamesOf(granted: Pick<ReadonlySet<string>, "has">): {
  readonly servers: boolean;
  readonly virtualServers: boolean;
} {
  return {
    servers: [permissions.manageServers, permissions.approveServers, permissions.useKillSwitch].some(
      (permission) => granted.has(permission),
    ),
    virtualServers: granted.has(permissions.manageServers),
  };
}
