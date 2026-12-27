import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IServersResource } from "../interfaces/IServersResource.ts";
import { readVersionedServer } from "./readVersionedServer.ts";
import { requireResourceId } from "./requireResourceId.ts";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `applyRecommendedPermissions` of the servers: `POST /v1/servers/{id}/apply-recommended-permissions`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that grants the chosen recommended permissions of a server.
 */
export function serverApplyRecommendedPermissionsOf(
  api: IGatewayApi,
): IServersResource["applyRecommendedPermissions"] {
  return async (id, grants, options) => {
    const checkedId = requireResourceId(id, "a server");
    if (!checkedId.isOk) return checkedId;
    return readVersionedServer(
      () =>
        api.POST("/api/mcp-gateway/v1/servers/{id}/apply-recommended-permissions", {
          params: {
            path: { id: checkedId.value },
            header: { "If-Match": options.ifMatch },
          },
          headers: {
            ...JSON_API_WRITE,
            ...(options.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
          },
          body: {
            data: {
              type: "recommended-permission-applications",
              attributes: { grants: grants.map((grant) => ({ ...grant, grantees: [...grant.grantees] })) },
            },
          },
          ...signalOption(options.signal),
        }),
      "POST /v1/servers/{id}/apply-recommended-permissions",
    );
  };
}
