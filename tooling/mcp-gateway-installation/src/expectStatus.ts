import { attemptSync, err, type IResult } from "@fundusstack/platform-sdk/core";
import { installationError } from "./installationError.ts";
import type { IHttpResponse } from "./interfaces/IHttpResponse.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";

/**
 * The response's JSON body when its status is `status`; otherwise what the response was. The body is not
 * checked against `TBody`: the caller names the shape it expects.
 *
 * @param response - A response of `sendRequest` or `callApi`, read in full.
 * @param status - The HTTP status the step expects.
 * @param what - The step, for the message of the error.
 * @returns The parsed body (`{}` when it is empty), or an error naming the status or the malformed body.
 */
export function expectStatus<TBody = Record<string, unknown>>(
  response: IHttpResponse,
  status: number,
  what: string,
): IResult<TBody, IInstallationError> {
  if (response.status !== status) {
    return err(
      installationError(
        `${what} answered ${response.status} instead of ${status}: ${response.text.slice(0, 2000)}`,
      ),
    );
  }
  const body = attemptSync((): TBody => JSON.parse(response.text === "" ? "{}" : response.text));
  return body.isOk ? body : err(installationError(`${what} answered a body that is not JSON.`, body.error));
}
