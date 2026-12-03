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
