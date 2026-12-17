import type { ApiError, JsonApiAnswer } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedServerCredentials } from "../interfaces/VersionedServerCredentials.ts";
import { toServerCredentials } from "./toServerCredentials.ts";

/** Sends a request answered with a server's credential configuration and returns it with its `ETag`. */
export async function readVersionedServerCredentials(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<IResult<VersionedServerCredentials, ApiError>> {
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
