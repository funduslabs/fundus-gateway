import type { JsonApiAnswer } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedPermission } from "../interfaces/VersionedPermission.ts";
import { toPermission } from "./toPermission.ts";

/** Sends a request answered with one grant and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedPermission(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<VersionedPermission> {
  let etag: string | null = null;
  const permission = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toPermission(value, operation),
  );
  if (etag === null || etag === "") throw jsonApi.malformedAnswer(operation);
  return { ...permission, etag };
}
