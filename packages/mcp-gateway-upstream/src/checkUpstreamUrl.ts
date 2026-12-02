import { upstreamError } from "./upstreamError.ts";

/**
 * The URL of an upstream server, when it may be called: `https`, or `http`
 * with `allowHttp`, no user info and no fragment. Anything else is
 * `upstream_url_refused`; the message never repeats the URL.
 */
export function checkUpstreamUrl(text: string, allowHttp: boolean): URL {
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw upstreamError("upstream_url_refused", "The upstream URL is not a URL.");
  }
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
    throw upstreamError(
      "upstream_url_refused",
      allowHttp ? "The upstream URL must use HTTPS or HTTP." : "The upstream URL must use HTTPS.",
    );
  }
  if (url.username !== "" || url.password !== "" || url.hash !== "") {
    throw upstreamError("upstream_url_refused", "The upstream URL must not hold user info or a fragment.", {
      origin: url.origin,
    });
  }
  return url;
}
