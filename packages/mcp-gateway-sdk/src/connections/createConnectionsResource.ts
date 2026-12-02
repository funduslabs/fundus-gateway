import { jsonApiAccept, signalOption } from "@funduslabs/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { ConnectionsResource } from "../interfaces/ConnectionsResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import { toConnectionAuthorization } from "./toConnectionAuthorization.ts";

/** Headers of a request with a JSON:API document. */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The caller's connections to target systems (`/v1/connection-authorizations`). */
export function createConnectionsResource(api: GatewayApi): ConnectionsResource {
  return {
    authorize: (serverId, options) =>
      jsonApi.readDocument(
        () =>
          api.POST("/v1/connection-authorizations", {
            headers: {
              ...JSON_API_WRITE,
              ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
            },
            body: { data: { type: "connection-authorizations", attributes: { serverId } } },
            ...signalOption(options?.signal),
          }),
        "POST /v1/connection-authorizations",
        toConnectionAuthorization,
      ),
  };
}
