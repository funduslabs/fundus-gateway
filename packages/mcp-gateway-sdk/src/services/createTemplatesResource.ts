import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import { collect } from "./collect.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { ITemplatesResource } from "../interfaces/ITemplatesResource.ts";
import { toTemplate } from "./toTemplate.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/templates";

/** The operation of one template, for errors. */
const GET = "GET /v1/templates/{id}";

/**
 * The catalog templates of the installation (`/v1/templates`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `templates` resource of the client.
 */
export function createTemplatesResource(api: IGatewayApi): ITemplatesResource {
  return {
    list: (options) =>
      collect(
        jsonApi.readPages((after) =>
          jsonApi.readResourcePage(
            () =>
              api.GET("/api/mcp-gateway/v1/templates", {
                params: {
                  query: { "page[size]": 200, ...(after === undefined ? {} : { "page[after]": after }) },
                },
                headers: jsonApiAccept,
                ...signalOption(options?.signal),
              }),
            LIST,
            (value) => toTemplate(value, LIST),
          ),
        ),
      ),
    get: (id, options) =>
      jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/templates/{id}", {
            params: { path: { id } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        GET,
        (value) => toTemplate(value, GET),
      ),
  };
}
