import { err, type IResult, ok } from "@fundusstack/core";
import type { UpstreamError } from "../interfaces/UpstreamError.ts";
import { upstreamError } from "./upstreamError.ts";

/**
 * The URL of an upstream server, when it may be called: `https`, or `http`
 * with `allowHttp`, no user info and no fragment. Anything else is
 * `upstream_url_refused`; the message never repeats the URL.
 */
export function checkUpstreamUrl(text: string, allowHttp: boolean): IResult<URL, UpstreamError> {
  const url = URL.parse(text);
  if (url === null) return err(upstreamError("upstream_url_refused", "The upstream URL is not a URL."));
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
    return err(
      upstreamError(
        "upstream_url_refused",
        allowHttp ? "The upstream URL must use HTTPS or HTTP." : "The upstream URL must use HTTPS.",
      ),
    );
  }
  if (url.username !== "" || url.password !== "" || url.hash !== "") {
    return err(
      upstreamError("upstream_url_refused", "The upstream URL must not hold user info or a fragment.", {
        origin: url.origin,
      }),
    );
  }
  return ok(url);
}
