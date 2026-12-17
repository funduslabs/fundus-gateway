import type { ApiError, JsonApiAnswer } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "./jsonApi.ts";

/**
 * Sends a command answered without content (`204`), such as a `DELETE`.
 *
 * @param request - The `openapi-fetch` request.
 * @returns Nothing, or the error of the answer.
 */
export async function sendWithoutContent(request: Promise<JsonApiAnswer>): Promise<IResult<void, ApiError>> {
  const answer = await jsonApi.answerOf(request);
  if (!answer.isOk) return answer;
  const { error, response } = answer.value;
  if (!response.ok) return err(jsonApi.toError(response, error));
  return ok(undefined);
}
