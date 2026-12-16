import type { JsonApiAnswer } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedServer } from "../interfaces/VersionedServer.ts";
import { toServer } from "./toServer.ts";

/** Sends a request answered with one server and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedServer(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<VersionedServer> {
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
  if (etag === null || etag === "") throw jsonApi.malformedAnswer(operation);
  return { ...server, etag };
}
