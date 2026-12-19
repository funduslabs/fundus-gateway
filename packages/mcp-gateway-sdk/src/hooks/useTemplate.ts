import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Template } from "../interfaces/Template.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One catalog template (`GET /v1/templates/{id}`). */
export function useTemplate(id: string): UseQueryResult<Template> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "templates", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.templates.get(id, { signal })),
  });
}
