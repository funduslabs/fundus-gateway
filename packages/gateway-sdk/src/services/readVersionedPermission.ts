import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IVersionedPermission } from "../interfaces/IVersionedPermission.ts";
import { toPermission } from "./toPermission.ts";

/**
 * Sends a request answered with one grant and returns it with its `ETag`; an answer without one is malformed.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The grant with its `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedPermission(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedPermission, IApiError>> {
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
