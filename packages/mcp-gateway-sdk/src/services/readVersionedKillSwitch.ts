import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IVersionedKillSwitch } from "../interfaces/IVersionedKillSwitch.ts";
import { toKillSwitch } from "./toKillSwitch.ts";

/**
 * Sends a request answered with one kill switch and returns it with its `ETag`; an answer without one is malformed.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The kill switch with its `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedKillSwitch(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedKillSwitch, IApiError>> {
  let etag: string | null = null;
  const killSwitch = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toKillSwitch(value, operation),
  );
  if (!killSwitch.isOk) return killSwitch;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...killSwitch.value, etag });
}
