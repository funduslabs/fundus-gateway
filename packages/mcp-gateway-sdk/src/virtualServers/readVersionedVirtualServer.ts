import type { JsonApiAnswer } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedVirtualServer } from "../interfaces/VersionedVirtualServer.ts";
import { toVirtualServer } from "./toVirtualServer.ts";

/** Sends a request answered with one virtual server and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedVirtualServer(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<VersionedVirtualServer> {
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
  if (etag === null || etag === "") throw jsonApi.malformedAnswer(operation);
  return { ...virtualServer, etag };
}
