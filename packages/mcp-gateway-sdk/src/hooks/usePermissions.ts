import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IPermission } from "../interfaces/IPermission.ts";
import type { IPermissionFilter } from "../interfaces/IPermissionFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tenant's grants (`GET /v1/permissions`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of grants; `apiErrorOf(query.error)` tells why it failed.
 */
export function usePermissions(
  input: ISortedListSelection<IPermissionFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<IPermission>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.permissions.page({ ...input, signal })),
  });
}
