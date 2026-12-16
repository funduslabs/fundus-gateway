import type { JsonApiAnswer } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedConnection } from "../interfaces/VersionedConnection.ts";
import { toConnection } from "./toConnection.ts";

/** Sends a request answered with one connection and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedConnection(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<VersionedConnection> {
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
  if (etag === null || etag === "") throw jsonApi.malformedAnswer(operation);
  return { ...connection, etag };
}
