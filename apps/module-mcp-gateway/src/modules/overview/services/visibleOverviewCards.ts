import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { OVERVIEW_CARDS } from "../constants/OVERVIEW_CARDS.ts";
import type { IOverviewCard } from "../interfaces/IOverviewCard.ts";

/**
 * The cards a viewer may see, by the permissions the gateway checks for
 * their data: the audit log's answers need
 * `mcp-gateway.read_audit`; what waits needs a permission to decide
 * approvals or re-identifications; what is stopped one that reads kill
 * switches or blocked servers. This only hides: the service enforces.
 * @param granted The viewer's permissions.
 * @returns The cards the viewer may see, in page order.
 */
export function visibleOverviewCards(granted: Pick<ReadonlySet<string>, "has">): readonly IOverviewCard[] {
  const readAudit = granted.has(PERMISSIONS.readAudit);
  const visible: Record<IOverviewCard, boolean> = {
    denied: readAudit,
    usage: readAudit,
    pending:
      granted.has(PERMISSIONS.approveServers) || (readAudit && granted.has(PERMISSIONS.reidentifyAudit)),
    wouldBeDenied: readAudit,
    stopped: [PERMISSIONS.useKillSwitch, PERMISSIONS.manageServers, PERMISSIONS.approveServers].some(
      (permission) => granted.has(permission),
    ),
  };
  return OVERVIEW_CARDS.filter((card) => visible[card]);
}
