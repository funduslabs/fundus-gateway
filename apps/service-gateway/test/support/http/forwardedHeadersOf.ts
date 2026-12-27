import type { IFakePlatform } from "@fundusstack/testing-sdk/fakes";

/**
 * The headers the platform proxy adds to every request it forwards: the
 * tenant origin the client reached it at (`X-Forwarded-Proto`,
 * `X-Forwarded-Host`), whose issuer `<origin>/` the gateway accepts JWTs
 * of. The fake platform's issuer is its URL with `/`, so a request sent to
 * the gateway directly names the fake platform's origin, as its proxy does,
 * unless `origin` names another tenant's.
 */
export function forwardedHeadersOf(
  fakePlatform: Pick<IFakePlatform, "url">,
  origin: string = fakePlatform.url,
): Record<string, string> {
  const url = new URL(origin);
  return { "x-forwarded-proto": url.protocol.slice(0, -1), "x-forwarded-host": url.host };
}
