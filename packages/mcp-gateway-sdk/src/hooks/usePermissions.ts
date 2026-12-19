import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Permission } from "../interfaces/Permission.ts";
import type { PermissionFilter } from "../interfaces/PermissionFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tenant's grants (`GET /v1/permissions`); pass the page's `after` for the next one. */
export function usePermissions(
  input: SortedListInput<PermissionFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<Permission>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.permissions.page({ ...input, signal })),
  });
}
