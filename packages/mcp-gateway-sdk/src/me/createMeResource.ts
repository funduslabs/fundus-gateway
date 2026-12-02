import { jsonApiAccept } from "../http/jsonApiAccept.ts";
import { readResource } from "../http/readResource.ts";
import { signalOption } from "../http/signalOption.ts";
import type { Caller } from "../interfaces/Caller.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { MeResource } from "../interfaces/MeResource.ts";

/** The caller as the gateway sees it (`/v1/me`). */
export function createMeResource(api: GatewayApi): MeResource {
  return {
    get: (options) =>
      readResource<Caller>(
        () => api.GET("/v1/me", { headers: jsonApiAccept, ...signalOption(options?.signal) }),
        { operation: "GET /v1/me", type: "callers" },
      ),
  };
}
