import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ICredentialMode } from "../interfaces/ICredentialMode.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * The credential modes the installation offers (`GET /v1/credential-modes`).
 *
 * @returns The query of every credential mode; `apiErrorOf(query.error)` tells why it failed.
 */
export function useCredentialModes(): UseQueryResult<ICredentialMode[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "credentialModes", "list"),
    queryFn: async ({ signal }) => valueOrThrow(await client.credentialModes.list({ signal })),
  });
}
