import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type {
  KillSwitch,
  KillSwitchFilter,
  Permission,
  PermissionFilter,
} from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type QueryClient, type UseQueryResult, useQuery } from "@tanstack/react-query";
import { collect, PAGE_SIZE } from "../../console/readAll.ts";

/**
 * `mcp-gateway.use_kill_switch`, which alone reads, triggers and releases
 * kill switches. A name of its own, since the React lint takes
 * `permissions.useKillSwitch` for a hook.
 */
// oxlint-disable-next-line react/rules-of-hooks -- a permission's name, not a hook
export const stopPermission: string = permissions.useKillSwitch;

/** Every grant matching `filter`, newest first (`mcp-gateway.manage_servers`). */
export function useAllPermissions(filter: PermissionFilter): UseQueryResult<readonly Permission[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "all", filter),
    queryFn: () => collect(client.permissions.list({ filter, sort: "-createdAt", pageSize: PAGE_SIZE })),
  });
}

/**
 * The kill switches matching `filter` that still stop their target
 * (`active` or `releasing`), newest first, for a session with
 * `mcp-gateway.use_kill_switch`; for anyone else the query never runs and
 * its data stays `undefined`, since the service refuses them the list.
 */
export function useKillSwitchesInEffect(
  filter: Omit<KillSwitchFilter, "status"> = {},
): UseQueryResult<readonly KillSwitch[]> {
  const { client, ...scope } = useMcpGatewayClient();
  const { permissions: granted } = usePlatform();
  const mayRead = granted.has(stopPermission);
  const query = useQuery({
    queryKey: mcpGatewayQueryKey(scope, "killSwitches", "inEffect", filter),
    queryFn: () =>
      collect(
        client.killSwitches.list({
          filter: { ...filter, status: ["active", "releasing"] },
          sort: "-triggeredAt",
          pageSize: PAGE_SIZE,
        }),
      ),
    enabled: mayRead,
  });
  // A disabled query still holds what it read before: a session that lost the permission sees none of it.
  return mayRead ? query : ({ ...query, data: undefined } as UseQueryResult<readonly KillSwitch[]>);
}

/**
 * Refetches what a change of access may have changed: the grants and every
 * permission check, the kill switches, and the servers and virtual servers
 * whose tools a kill switch or observe mode makes (un)available.
 */
export async function refetchAccess(
  queryClient: QueryClient,
  scope: Parameters<typeof mcpGatewayQueryKey>[0],
): Promise<void> {
  await Promise.all(
    ["permissions", "killSwitches", "servers", "virtual-servers", "audit", "overview"].map((resource) =>
      queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, resource) }),
    ),
  );
}
