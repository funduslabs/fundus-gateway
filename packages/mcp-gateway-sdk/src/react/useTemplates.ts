import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Template } from "../interfaces/Template.ts";
import { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "./valueOrThrow.ts";

/** The catalog templates (`GET /v1/templates`). */
export function useTemplates(): UseQueryResult<Template[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "templates", "list"),
    queryFn: async ({ signal }) => valueOrThrow(await client.templates.list({ signal })),
  });
}
