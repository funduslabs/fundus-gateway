import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { ITourResource } from "../interfaces/ITourResource.ts";
import { readVersionedTour } from "./readVersionedTour.ts";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * How far the caller got in the guided tour (`/v1/me/tour`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `tour` resource of the client.
 */
export function createTourResource(api: IGatewayApi): ITourResource {
  return {
    get: (options) =>
      readVersionedTour(
        () =>
          api.GET("/api/mcp-gateway/v1/me/tour", {
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/me/tour",
      ),
    update: (id, place, options) =>
      readVersionedTour(
        () =>
          api.PATCH("/api/mcp-gateway/v1/me/tour", {
            params: { header: { "If-Match": options.ifMatch } },
            headers: JSON_API_WRITE,
            body: { data: { type: "tours", id, attributes: { ...place } } },
            ...signalOption(options.signal),
          }),
        "PATCH /v1/me/tour",
      ),
  };
}
