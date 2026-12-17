import type { ApiError, JsonApiAnswer } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedPermission } from "../interfaces/VersionedPermission.ts";
import { toPermission } from "./toPermission.ts";

/** Sends a request answered with one grant and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedPermission(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<IResult<VersionedPermission, ApiError>> {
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
  if (!permission.isOk) return permission;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...permission.value, etag });
}
