import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { KillSwitch } from "../interfaces/KillSwitch.ts";
import type { KillSwitchFilter } from "../interfaces/KillSwitchFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tenant's kill switches (`GET /v1/kill-switches`); pass the page's `after` for the next one. */
export function useKillSwitches(
  input: SortedListInput<KillSwitchFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<KillSwitch>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "killSwitches", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.killSwitches.page({ ...input, signal })),
  });
}
