import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ITemplate } from "../interfaces/ITemplate.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One catalog template (`GET /v1/templates/{id}`).
 *
 * @param id - The id of the catalog template.
 * @returns The query of the template; `apiErrorOf(query.error)` tells why it failed.
 */
export function useTemplate(id: string): UseQueryResult<ITemplate> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "templates", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.templates.get(id, { signal })),
  });
}
