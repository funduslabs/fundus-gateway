import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IKillSwitch } from "../interfaces/IKillSwitch.ts";
import type { IKillSwitchFilter } from "../interfaces/IKillSwitchFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tenant's kill switches (`GET /v1/kill-switches`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of kill switches; `apiErrorOf(query.error)` tells why it failed.
 */
export function useKillSwitches(
  input: ISortedListSelection<IKillSwitchFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<IKillSwitch>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "killSwitches", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.killSwitches.page({ ...input, signal })),
  });
}
