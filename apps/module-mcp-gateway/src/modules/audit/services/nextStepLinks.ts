import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import type { INextStepLink } from "../interfaces/INextStepLink.ts";

/** Who may open a server's page, as the page itself decides. */
const serverPage = [PERMISSIONS.manageServers, PERMISSIONS.approveServers];

/**
 * The links of a next step, for whoever may take it.
 * @param record The record whose next step is linked.
 * @returns The links, each with the permissions that open its page.
 */
export function nextStepLinks(record: IAuditRecord): INextStepLink[] {
  const rule = record.explanation.rule;
  const server = record.serverId;
  const links: INextStepLink[] = [];
  if ((rule === "permission_missing" || rule === "observe_mode") && server !== null)
    links.push({
      area: consoleAreas.access,
      segments: ["servers", server],
      key: "openAccess",
      // Granting is the next step; the access page shows grants only to who may grant.
      permissions: [PERMISSIONS.manageServers],
    });
  if (rule === "awaiting_approval")
    links.push({
      area: consoleAreas.approvals,
      segments: [],
      key: "openApprovals",
      permissions: [PERMISSIONS.approveServers],
    });
  if (rule === "stopped")
    links.push({
      area: consoleAreas.killSwitches,
      segments: [],
      key: "openKillSwitches",
      permissions: [PERMISSIONS.useKillSwitch],
    });
  if ((rule === "stopped" || rule === "server_unchecked") && server !== null)
    links.push({
      area: consoleAreas.servers,
      segments: [server],
      key: "openServer",
      permissions: serverPage,
    });
  return links;
}
