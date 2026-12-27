import {
  type IApiError,
  jsonApiAccept,
  type IResourcePage,
  signalOption,
} from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { collect } from "./collect.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IReadRecommendedPermissionsPageArgs } from "../interfaces/IReadRecommendedPermissionsPageArgs.ts";
import type { IRecommendedPermission } from "../interfaces/IRecommendedPermission.ts";
import type { IServersResource } from "../interfaces/IServersResource.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { toRecommendedPermission } from "./toRecommendedPermission.ts";

/** The operation of the recommended permissions, for errors. */
const OPERATION = "GET /v1/servers/{id}/recommended-permissions";

/**
 * One page of the recommended permissions of a server; it adds the page's `ETag` to `etags`.
 *
 * @param args - The client, the server, the cursor, the signal and the `ETag`s read so far.
 * @returns The page, or the error of the request.
 */
function readRecommendedPermissionsPage(
  args: IReadRecommendedPermissionsPageArgs,
): Promise<IResult<IResourcePage<IRecommendedPermission>, IApiError>> {
  const { api, after } = args;
  return jsonApi.readResourcePage(
    async () => {
      const answer = await api.GET("/api/mcp-gateway/v1/servers/{id}/recommended-permissions", {
        params: {
          path: { id: args.serverId },
          query: { "page[size]": 200, ...(after === undefined ? {} : { "page[after]": after }) },
        },
        headers: jsonApiAccept,
        ...signalOption(args.signal),
      });
      args.etags.add(answer.response.headers.get("etag"));
      return answer;
    },
    OPERATION,
    toRecommendedPermission,
  );
}

/**
 * The one `ETag` of all pages, if every page carried the same non-empty one.
 *
 * @param etags - The `ETag`s of the pages.
 * @returns The `ETag`, or `undefined` when the pages carried none, an empty one or several.
 */
function soleEtagOf(etags: ReadonlySet<string | null>): string | undefined {
  const [etag] = etags;
  if (etags.size !== 1 || etag === null || etag === undefined || etag === "") return undefined;
  return etag;
}

/**
 * `recommendedPermissions` of the servers: `GET /v1/servers/{id}/recommended-permissions`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads every recommended permission of a server with their `ETag`.
 */
export function serverRecommendedPermissionsOf(api: IGatewayApi): IServersResource["recommendedPermissions"] {
  return async (id, options) => {
    const serverId = requireResourceId(id, "a server");
    if (!serverId.isOk) return serverId;
    // Every page carries the `ETag` of all recommendations; they must not change while the pages are read.
    const etags = new Set<string | null>();
    const signal = options?.signal;
    const items = await collect(
      jsonApi.readPages((after) =>
        readRecommendedPermissionsPage({ api, serverId: serverId.value, after, signal, etags }),
      ),
    );
    const etag = soleEtagOf(etags);
    if (!items.isOk) return items;
    if (etag === undefined) return err(jsonApi.malformedAnswer(OPERATION));
    return ok({ items: items.value, etag });
  };
}
