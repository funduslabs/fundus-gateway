import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IVersionedVirtualServer } from "../interfaces/IVersionedVirtualServer.ts";
import { toVirtualServer } from "./toVirtualServer.ts";

/**
 * Sends a request answered with one virtual server and returns it with its `ETag`; an answer without one is malformed.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The virtual server with its `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedVirtualServer(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedVirtualServer, IApiError>> {
  let etag: string | null = null;
  const virtualServer = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toVirtualServer(value, operation),
  );
  if (!virtualServer.isOk) return virtualServer;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...virtualServer.value, etag });
}
