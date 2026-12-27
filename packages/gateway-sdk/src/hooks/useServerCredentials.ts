import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVersionedServerCredentials } from "../interfaces/IVersionedServerCredentials.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * A server's credential configuration with its `ETag` (`GET /v1/servers/{id}/credentials`), for a change with `ifMatch`.
 *
 * @param id - The id of the server whose credential configuration to read.
 * @returns The query of the credential configuration with its `ETag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function useServerCredentials(id: string): UseQueryResult<IVersionedServerCredentials> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "servers", "credentials", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.credentials(id, { signal })),
  });
}
