import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ITemplate } from "../interfaces/ITemplate.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * The catalog templates (`GET /v1/templates`).
 *
 * @returns The query of every template of the catalog; `apiErrorOf(query.error)` tells why it failed.
 */
export function useTemplates(): UseQueryResult<ITemplate[]> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "templates", "list"),
    queryFn: async ({ signal }) => valueOrThrow(await client.templates.list({ signal })),
  });
}
