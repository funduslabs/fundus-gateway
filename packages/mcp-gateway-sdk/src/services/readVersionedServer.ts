import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IVersionedServer } from "../interfaces/IVersionedServer.ts";
import { toServer } from "./toServer.ts";

/**
 * Sends a request answered with one server and returns it with its `ETag`; an answer without one is malformed.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The server with its `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedServer(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedServer, IApiError>> {
  let etag: string | null = null;
  const server = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toServer(value, operation),
  );
  if (!server.isOk) return server;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...server.value, etag });
}
