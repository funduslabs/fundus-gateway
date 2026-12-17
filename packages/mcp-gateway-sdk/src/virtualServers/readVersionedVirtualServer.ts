import type { ApiError, JsonApiAnswer } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedVirtualServer } from "../interfaces/VersionedVirtualServer.ts";
import { toVirtualServer } from "./toVirtualServer.ts";

/** Sends a request answered with one virtual server and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedVirtualServer(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<IResult<VersionedVirtualServer, ApiError>> {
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
