import { attemptSync, err, type IResult, ok } from "@fundusstack/core";
import { installationError } from "./installationError.ts";
import type { HttpResponse } from "./interfaces/HttpResponse.ts";
import type { InstallationError } from "./interfaces/InstallationError.ts";

/** The response's JSON body when its status is `status`; otherwise what the response was. */
export function expectStatus<Body = Record<string, unknown>>(
  response: HttpResponse,
  status: number,
  what: string,
): IResult<Body, InstallationError> {
  if (response.status !== status) {
    return err(
      installationError(
        `${what} answered ${response.status} instead of ${status}: ${response.text.slice(0, 2000)}`,
      ),
    );
  }
  if (response.text === "") return ok({} as Body);
  const body = attemptSync(() => JSON.parse(response.text) as Body);
  return body.isOk ? body : err(installationError(`${what} answered a body that is not JSON.`, body.error));
}
