import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IServersResource } from "../interfaces/IServersResource.ts";
import { readVersionedServerCredentials } from "./readVersionedServerCredentials.ts";
import { requireResourceId } from "./requireResourceId.ts";

/**
 * `credentials` of the servers: `GET /v1/servers/{id}/credentials`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads the credential configuration of a server with its version.
 */
export function serverCredentialsOf(api: IGatewayApi): IServersResource["credentials"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a server");
    if (!checkedId.isOk) return checkedId;
    return readVersionedServerCredentials(
      () =>
        api.GET("/api/mcp-gateway/v1/servers/{id}/credentials", {
          params: { path: { id: checkedId.value } },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      "GET /v1/servers/{id}/credentials",
    );
  };
}
