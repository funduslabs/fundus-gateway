import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";

/**
 * Whose names an answer may show the viewer, by their current permissions: servers and tools to who may read servers, virtual servers
 * to who manages them. Applied when rendering too, so an answer cached
 * before a role changed shows ids, as the gateway would now answer.
 * @param granted The viewer's permissions.
 * @returns Whether servers and tools, and whether virtual servers, are named.
 */
export function overviewNamesOf(granted: Pick<ReadonlySet<string>, "has">): {
  readonly servers: boolean;
  readonly virtualServers: boolean;
} {
  return {
    servers: [PERMISSIONS.manageServers, PERMISSIONS.approveServers, PERMISSIONS.useKillSwitch].some(
      (permission) => granted.has(permission),
    ),
    virtualServers: granted.has(PERMISSIONS.manageServers),
  };
}
