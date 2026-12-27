import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IVersionedServerCredentials } from "../interfaces/IVersionedServerCredentials.ts";
import { toServerCredentials } from "./toServerCredentials.ts";

/**
 * Sends a request answered with a server's credential configuration and returns it with its `ETag`.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The credential configuration with its `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedServerCredentials(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedServerCredentials, IApiError>> {
  let etag: string | null = null;
  const credentials = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toServerCredentials(value, operation),
  );
  if (!credentials.isOk) return credentials;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...credentials.value, etag });
}
