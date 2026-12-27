import type { IApiError, IJsonApiAnswer } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";

/**
 * Sends a command answered without content (`204`), such as a `DELETE`.
 *
 * @param request - The `openapi-fetch` request.
 * @returns Nothing, or the error of the answer.
 */
export async function sendWithoutContent(
  request: Promise<IJsonApiAnswer>,
): Promise<IResult<void, IApiError>> {
  const answer = await jsonApi.answerOf(request);
  if (!answer.isOk) return answer;
  const { error, response } = answer.value;
  if (!response.ok) return err(jsonApi.toError(response, error));
  return ok(undefined);
}
