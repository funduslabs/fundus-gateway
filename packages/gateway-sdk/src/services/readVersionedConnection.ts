import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IVersionedConnection } from "../interfaces/IVersionedConnection.ts";
import { toConnection } from "./toConnection.ts";

/**
 * Sends a request answered with one connection and returns it with its `ETag`; an answer without one is malformed.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The connection with its `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedConnection(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedConnection, IApiError>> {
  let etag: string | null = null;
  const connection = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toConnection(value, operation),
  );
  if (!connection.isOk) return connection;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...connection.value, etag });
}
