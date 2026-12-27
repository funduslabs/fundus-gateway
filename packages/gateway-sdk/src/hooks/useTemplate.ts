import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ITemplate } from "../interfaces/ITemplate.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One catalog template (`GET /v1/templates/{id}`).
 *
 * @param id - The id of the catalog template.
 * @returns The query of the template; `apiErrorOf(query.error)` tells why it failed.
 */
export function useTemplate(id: string): UseQueryResult<ITemplate> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "templates", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.templates.get(id, { signal })),
  });
}
