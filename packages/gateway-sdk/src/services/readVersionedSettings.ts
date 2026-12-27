import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IVersionedSettings } from "../interfaces/IVersionedSettings.ts";
import { jsonApi } from "./jsonApi.ts";
import { toSettings } from "./toSettings.ts";

/**
 * Sends a request answered with the settings and returns them with their `ETag`; an answer without one is malformed.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The settings with their `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedSettings(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedSettings, IApiError>> {
  let etag: string | null = null;
  const settings = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toSettings(value, operation),
  );
  if (!settings.isOk) return settings;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...settings.value, etag });
}
