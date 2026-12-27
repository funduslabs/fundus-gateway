import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { callApi } from "./callApi.ts";
import type { CookieJar } from "./CookieJar.ts";
import { environment } from "./environment.ts";
import { expectStatus } from "./expectStatus.ts";
import { installationError } from "./installationError.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";
import { sendRequest } from "./sendRequest.ts";

/**
 * The redirect after the consent the first authorization asks for, or the redirect itself.
 *
 * @param redirect - Where the authorization request redirected to.
 * @param browser - The console session that consents.
 * @returns The redirect to the client, or why the consent failed.
 */
async function afterConsent(redirect: URL, browser: CookieJar): Promise<IResult<URL, IInstallationError>> {
  if (`${redirect.origin}${redirect.pathname}` !== `${environment.baseUrl}/consent`) return ok(redirect);
  const decision = await callApi({
    method: "POST",
    path: `/api/platform/v1/auth/authorizations/${redirect.searchParams.get("authorization")}/decide`,
    jar: browser,
    body: { data: { type: "authorization-decisions", attributes: { isApproved: true } } },
  });
  if (!decision.isOk) return decision;
  const decided = expectStatus<{ meta: { redirectUri: string } }>(decision.value, 200, "The consent");
  return decided.isOk ? ok(new URL(decided.value.meta.redirectUri)) : decided;
}

/**
 * The authorization code of an authorization request, sent with the console session.
 *
 * @param url - The authorization request.
 * @param browser - The console session of the person the client acts for.
 * @returns The code, or the step that failed.
 */
export async function authorizationCodeOf(
  url: URL,
  browser: CookieJar,
): Promise<IResult<string, IInstallationError>> {
  const answer = await sendRequest({ url: url.href, jar: browser });
  if (!answer.isOk) return answer;
  const response = answer.value;
  const location = response.headers["location"];
  if (response.status !== 302 && response.status !== 303) {
    return err(installationError(`${url.href} answered ${response.status}: ${response.text.slice(0, 500)}`));
  }
  const redirect = await afterConsent(new URL(location ?? "", url), browser);
  if (!redirect.isOk) return redirect;
  const code = redirect.value.searchParams.get("code");
  if (code === null)
    return err(installationError(`The authorization ended without a code: ${redirect.value.href}`));
  return ok(code);
}
