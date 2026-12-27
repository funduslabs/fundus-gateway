import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IServersResource } from "../interfaces/IServersResource.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { toTool } from "./toTool.ts";

/**
 * `tools` of the servers: `GET /v1/servers/{id}/tools`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that gives the list operations of the tools of a server.
 */
export function serverToolsOf(api: IGatewayApi): IServersResource["tools"] {
  return (id) => {
    const operation = "GET /v1/servers/{id}/tools";
    const serverId = requireResourceId(id, "a server");
    return jsonApi.listOperations(async (input, after, signal) => {
      if (!serverId.isOk) return serverId;
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/servers/{id}/tools", {
            params: { path: { id: serverId.value }, query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        operation,
        toTool,
      );
    });
  };
}
