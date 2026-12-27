import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IServersResource } from "../interfaces/IServersResource.ts";
import { readVersionedServerCredentials } from "./readVersionedServerCredentials.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { serverCredentialsAttributesOf } from "./serverCredentialsAttributesOf.ts";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `updateCredentials` of the servers: `PATCH /v1/servers/{id}/credentials`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that changes the credential configuration of a server.
 */
export function serverUpdateCredentialsOf(api: IGatewayApi): IServersResource["updateCredentials"] {
  return async (id, changes, options) => {
    const checkedId = requireResourceId(id, "a server");
    if (!checkedId.isOk) return checkedId;
    return readVersionedServerCredentials(
      () =>
        api.PATCH("/api/mcp-gateway/v1/servers/{id}/credentials", {
          params: {
            path: { id: checkedId.value },
            header: { "If-Match": options.ifMatch },
          },
          headers: JSON_API_WRITE,
          body: {
            data: { type: "server-credentials", id, attributes: serverCredentialsAttributesOf(changes) },
          },
          ...signalOption(options.signal),
        }),
      "PATCH /v1/servers/{id}/credentials",
    );
  };
}
