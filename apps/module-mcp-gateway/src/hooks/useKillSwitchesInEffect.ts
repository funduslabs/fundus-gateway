import { collect, type IKillSwitch, type IKillSwitchFilter } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../constants/PAGE_SIZE.ts";
import { stopPermission } from "../constants/stopPermission.ts";

/**
 * The kill switches matching `filter` that still stop their target
 * (`active` or `releasing`), newest first, for a session with
 * `mcp-gateway.use_kill_switch`; for anyone else the query never runs and
 * its data stays `undefined`, since the service refuses them the list.
 * @param filter The filter of the kill switches, without their status.
 * @returns The query of the kill switches in effect.
 */
export function useKillSwitchesInEffect(
  filter: Omit<IKillSwitchFilter, "status"> = {},
): UseQueryResult<readonly IKillSwitch[] | undefined> {
  const { client, ...scope } = useMcpGatewayClient();
  const { permissions: granted } = usePlatform();
  const canRead = granted.has(stopPermission);
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "killSwitches", "inEffect", filter),
    queryFn: async () =>
      valueOrThrow(
        await collect(
          client.killSwitches.list({
            filter: { ...filter, status: ["active", "releasing"] },
            sort: "-triggeredAt",
            pageSize: PAGE_SIZE,
          }),
        ),
      ),
    enabled: canRead,
    // A disabled query still holds what it read before: a session that lost the permission sees none of it.
    select: (killSwitches): readonly IKillSwitch[] | undefined => (canRead ? killSwitches : undefined),
  });
}
