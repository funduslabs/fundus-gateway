import { jsonApiAccept, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { GatewayResource } from "../interfaces/GatewayResource.ts";
import { toGateway } from "./toGateway.ts";

/** The gateway of the caller's tenant (`/v1/gateway`). */
export function createGatewayResource(api: GatewayApi): GatewayResource {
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
