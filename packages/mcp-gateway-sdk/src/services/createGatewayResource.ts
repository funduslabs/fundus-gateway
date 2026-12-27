import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IGatewayResource } from "../interfaces/IGatewayResource.ts";
import { toGateway } from "./toGateway.ts";

/**
 * The gateway of the caller's tenant (`/v1/gateway`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `gateway` resource of the client.
 */
export function createGatewayResource(api: IGatewayApi): IGatewayResource {
  return {
    create: (options) =>
      jsonApi.readDocument(
        () =>
          api.POST("/api/mcp-gateway/v1/gateway", {
            headers: {
              ...jsonApiAccept,
              ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
            },
            ...signalOption(options?.signal),
          }),
        "POST /v1/gateway",
        toGateway,
      ),
  };
}
