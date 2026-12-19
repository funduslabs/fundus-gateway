import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ClientSetup } from "../interfaces/ClientSetup.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** How MCP clients connect to a virtual server of the catalog (`GET /v1/catalog/virtual-servers/{id}/client-setup`). */
export function useClientSetup(id: string): UseQueryResult<ClientSetup> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "client-setups", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.catalog.clientSetup(id, { signal })),
  });
}
