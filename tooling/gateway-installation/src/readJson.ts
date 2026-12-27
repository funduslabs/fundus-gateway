import type { IResult } from "@fundusstack/platform-sdk/core";
import { expectStatus } from "./expectStatus.ts";
import type { IHttpRequest } from "./interfaces/IHttpRequest.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";
import { sendRequest } from "./sendRequest.ts";

/**
 * Sends a request and reads its JSON body, answered with `status`.
 *
 * @param request - The request.
 * @param status - The HTTP status the request answers with.
 * @param what - The step, for the message of the error.
 * @returns The parsed body, or why the request failed.
 */
export async function readJson<TBody>(
  request: IHttpRequest,
  status: number,
  what: string,
): Promise<IResult<TBody, IInstallationError>> {
  const answer = await sendRequest(request);
  return answer.isOk ? expectStatus<TBody>(answer.value, status, what) : answer;
}
