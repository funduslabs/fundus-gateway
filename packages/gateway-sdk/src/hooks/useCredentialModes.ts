import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ICredentialMode } from "../interfaces/ICredentialMode.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * The credential modes the installation offers (`GET /v1/credential-modes`).
 *
 * @returns The query of every credential mode; `apiErrorOf(query.error)` tells why it failed.
 */
export function useCredentialModes(): UseQueryResult<ICredentialMode[]> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "credentialModes", "list"),
    queryFn: async ({ signal }) => valueOrThrow(await client.credentialModes.list({ signal })),
  });
}
