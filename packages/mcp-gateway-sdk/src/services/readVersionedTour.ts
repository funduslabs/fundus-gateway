import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IVersionedTour } from "../interfaces/IVersionedTour.ts";
import { jsonApi } from "./jsonApi.ts";
import { toTour } from "./toTour.ts";

/**
 * Sends a request answered with a tour and returns it with its `ETag`; an answer without one is malformed.
 *
 * @param request - Sends the request; called once.
 * @param operation - The operation, for errors.
 * @returns The tour with its `ETag`, or the error of the request; an answer without an `ETag` is `internal` (`502`).
 */
export async function readVersionedTour(
  request: () => Promise<IJsonApiAnswer>,
  operation: string,
): Promise<IResult<IVersionedTour, IApiError>> {
  let etag: string | null = null;
  const tour = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toTour(value, operation),
  );
  if (!tour.isOk) return tour;
  if (etag === null || etag === "") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...tour.value, etag });
}
