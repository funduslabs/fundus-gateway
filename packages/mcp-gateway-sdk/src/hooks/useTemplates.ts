import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ITemplate } from "../interfaces/ITemplate.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * The catalog templates (`GET /v1/templates`).
 *
 * @returns The query of every template of the catalog; `apiErrorOf(query.error)` tells why it failed.
 */
export function useTemplates(): UseQueryResult<ITemplate[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "templates", "list"),
    queryFn: async ({ signal }) => valueOrThrow(await client.templates.list({ signal })),
  });
}
