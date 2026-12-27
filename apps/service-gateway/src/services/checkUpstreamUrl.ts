import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/**
 * The URL of an upstream server, when it may be called: `https`, or `http`
 * with `isHttpAllowed`, no user info and no fragment. Anything else is
 * `upstream_url_refused`; the message never repeats the URL.
 *
 * @param text - The URL of the upstream server as it is stored.
 * @param isHttpAllowed - Whether the operator allows plain `http` upstream URLs.
 * @returns The parsed URL, or `upstream_url_refused`.
 */
export function checkUpstreamUrl(text: string, isHttpAllowed: boolean): IResult<URL, IUpstreamError> {
  const url = URL.parse(text);
  if (url === null)
    return err(upstreamError({ code: "upstream_url_refused", detail: "The upstream URL is not a URL." }));
  if (url.protocol !== "https:" && !(isHttpAllowed && url.protocol === "http:")) {
    return err(
      upstreamError({
        code: "upstream_url_refused",
        detail: isHttpAllowed
          ? "The upstream URL must use HTTPS or HTTP."
          : "The upstream URL must use HTTPS.",
      }),
    );
  }
  if (url.username !== "" || url.password !== "" || url.hash !== "") {
    return err(
      upstreamError({
        code: "upstream_url_refused",
        detail: "The upstream URL must not hold user info or a fragment.",
        details: { origin: url.origin },
      }),
    );
  }
  return ok(url);
}
