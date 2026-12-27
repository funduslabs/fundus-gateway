import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ISettingChange } from "../interfaces/ISettingChange.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/**
 * One page of the changes of the gateway settings (`GET /v1/setting-changes`); pass the page's `after` for the next one.
 *
 * @param input - The sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of changes; `apiErrorOf(query.error)` tells why it failed.
 */
export function useSettingChanges(
  input: ISortedListSelection<Readonly<Record<never, never>>> & IPageCursor = {},
): UseQueryResult<IResourcePage<ISettingChange>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "settings", "changes", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.settings.changes.page({ ...input, signal })),
  });
}
