import type { CookieJar } from "./CookieJar.ts";
import { environment } from "./environment.ts";
import type { IResult } from "@fundusstack/core";
import type { HttpResponse } from "./interfaces/HttpResponse.ts";
import type { InstallationError } from "./interfaces/InstallationError.ts";
import { sendRequest } from "./sendRequest.ts";

/** The media type of the platform's and the gateway's resources. */
const JSON_API = "application/vnd.api+json";

/**
 * Calls a JSON:API operation at the installation's origin with a browser's
 * cookies (`jar`) or a bearer token, as the console or a script would.
 */
export function callApi(input: {
  readonly method?: string;
  readonly path: string;
  readonly body?: unknown;
  readonly jar?: CookieJar;
  readonly bearerToken?: string;
  /** The body's media type when it is not a JSON:API document. */
  readonly contentType?: string;
  /** Further request headers, such as `if-match`. */
  readonly headers?: Readonly<Record<string, string>>;
}): Promise<IResult<HttpResponse, InstallationError>> {
  return sendRequest({
    method: input.method ?? "GET",
    url: `${environment.baseUrl}${input.path}`,
    headers: {
      accept: JSON_API,
      ...(input.body === undefined ? {} : { "content-type": input.contentType ?? JSON_API }),
      ...(input.bearerToken === undefined ? {} : { authorization: `Bearer ${input.bearerToken}` }),
      ...input.headers,
    },
    ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
    ...(input.jar === undefined ? {} : { jar: input.jar }),
  });
}
