import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IMeResource } from "../interfaces/IMeResource.ts";
import { toCaller } from "./toCaller.ts";

/**
 * The caller as the gateway sees it (`/v1/me`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `me` resource of the client.
 */
export function createMeResource(api: IGatewayApi): IMeResource {
  return {
    get: (options) =>
      jsonApi.readDocument(
        () => api.GET("/api/mcp-gateway/v1/me", { headers: jsonApiAccept, ...signalOption(options?.signal) }),
        "GET /v1/me",
        toCaller,
      ),
  };
}
