import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import { collect } from "./collect.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { ICredentialModesResource } from "../interfaces/ICredentialModesResource.ts";
import { toCredentialMode } from "./toCredentialMode.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/credential-modes";

/**
 * The credential modes of the installation (`/v1/credential-modes`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `credentialModes` resource of the client.
 */
export function createCredentialModesResource(api: IGatewayApi): ICredentialModesResource {
  return {
    list: (options) =>
      collect(
        jsonApi.readPages((after) =>
          jsonApi.readResourcePage(
            () =>
              api.GET("/api/mcp-gateway/v1/credential-modes", {
                params: {
                  query: { "page[size]": 200, ...(after === undefined ? {} : { "page[after]": after }) },
                },
                headers: jsonApiAccept,
                ...signalOption(options?.signal),
              }),
            LIST,
            (value) => toCredentialMode(value, LIST),
          ),
        ),
      ),
  };
}
