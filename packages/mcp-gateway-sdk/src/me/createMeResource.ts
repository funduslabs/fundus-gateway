import { jsonApiAccept, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { MeResource } from "../interfaces/MeResource.ts";
import { toCaller } from "./toCaller.ts";

/** The caller as the gateway sees it (`/v1/me`). */
export function createMeResource(api: GatewayApi): MeResource {
  return {
    get: (options) =>
      jsonApi.readDocument(
        () => api.GET("/api/mcp-gateway/v1/me", { headers: jsonApiAccept, ...signalOption(options?.signal) }),
        "GET /v1/me",
        toCaller,
      ),
  };
}
