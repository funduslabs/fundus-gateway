/**
 * @file The client of `@fundusstack/mcp-gateway-installation` as the seed
 * uses it: each function gives its value and throws its error, so a failed
 * step ends the seed with what went wrong. The installation client returns
 * results (07 Code style § 7.10); the seed still throws (FUN-261).
 */
import {
  callApi as callApiResult,
  connectClient as connectClientResult,
  expectStatus as expectStatusResult,
  type IHttpResponse,
  type IInstallationError,
  sendRequest as sendRequestResult,
  totpOf as totpOfResult,
} from "@fundusstack/mcp-gateway-installation";

export { CookieJar, environment } from "@fundusstack/mcp-gateway-installation";
export type { IHttpResponse } from "@fundusstack/mcp-gateway-installation";

/** The value of a result of the installation client, or its error thrown. */
function valueOf<TValue>(
  result:
    | { readonly isOk: true; readonly value: TValue }
    | { readonly isOk: false; readonly error: IInstallationError },
): TValue {
  if (result.isOk) return result.value;
  throw new Error(result.error.detail, { cause: result.error.cause });
}

/** `callApi`, throwing its error. */
export async function callApi(input: Parameters<typeof callApiResult>[0]): Promise<IHttpResponse> {
  return valueOf(await callApiResult(input));
}

/** `sendRequest`, throwing its error. */
export async function sendRequest(input: Parameters<typeof sendRequestResult>[0]): Promise<IHttpResponse> {
  return valueOf(await sendRequestResult(input));
}

/** `expectStatus`, throwing its error. */
export function expectStatus<Body = Record<string, unknown>>(
  response: IHttpResponse,
  status: number,
  what: string,
): Body {
  return valueOf(expectStatusResult<Body>(response, status, what));
}

/** `totpOf`, throwing its error. */
export function totpOf(uri: string, now?: number): string {
  return valueOf(totpOfResult(uri, now));
}

/** `connectClient`, throwing its errors and those of `accessToken`. */
export async function connectClient(
  ...args: Parameters<typeof connectClientResult>
): Promise<{ accessToken(): Promise<string> }> {
  const client = valueOf(await connectClientResult(...args));
  return { accessToken: async () => valueOf(await client.accessToken()) };
}
