import type { ApiError, JsonApiAnswer } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedConnection } from "../interfaces/VersionedConnection.ts";
import { toConnection } from "./toConnection.ts";

/** Sends a request answered with one connection and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedConnection(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<IResult<VersionedConnection, ApiError>> {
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
