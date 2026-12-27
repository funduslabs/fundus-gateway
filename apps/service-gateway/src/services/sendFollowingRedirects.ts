import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { ISendFollowingRedirectsArgs } from "../interfaces/ISendFollowingRedirectsArgs.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import { discardBody } from "./discardBody.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/** Most redirects followed for one request. */
const MAX_REDIRECTS = 3;

/**
 * Sends one hop of the request to `url`.
 *
 * @param args - The request, its body, its signal and how a rejection maps.
 * @param url - The URL of the hop.
 * @returns The response of the hop, or its upstream error.
 */
async function sendHop(
  args: ISendFollowingRedirectsArgs,
  url: URL,
): Promise<IResult<Response, IUpstreamError>> {
  const { input, body, signal, fail } = args;
  // `send` may still reject, e.g. on abort.
  const sent = await attempt(() =>
    input.send({ url, tenantId: input.tenantId, method: "POST", headers: input.headers, body, signal }),
  );
  if (!sent.isOk) return err(fail(sent.error));
  // An abort is the caller's cancellation or the timeout, whatever the transport made of it.
  if (!sent.value.isOk) return err(signal.aborted ? fail(signal.reason) : sent.value.error);
  return ok(sent.value.value);
}

/**
 * Whether a redirect target stays on the server's own origin, without user info.
 *
 * @param target - The target of the redirect.
 * @param origin - The checked URL of the server.
 * @returns Whether the gateway may follow the redirect there.
 */
function isOnOrigin(target: URL, origin: URL): boolean {
  return (
    target.protocol === origin.protocol &&
    target.origin === origin.origin &&
    target.username === "" &&
    target.password === ""
  );
}

/**
 * The target of a redirect the gateway follows: a `307` or `308` to the server's own origin.
 *
 * @param response - The redirect.
 * @param url - The URL of the hop that was redirected, which a relative `Location` resolves against.
 * @param origin - The checked URL of the server.
 * @returns The target, or `null` for a redirect the gateway does not follow.
 */
function redirectTargetOf(response: Response, url: URL, origin: URL): URL | null {
  const { status } = response;
  const location = response.headers.get("location");
  const target = location === null ? null : URL.parse(location, url);
  if ((status !== 307 && status !== 308) || target === null || !isOnOrigin(target, origin)) return null;
  return target;
}

/**
 * Sends the request, following the redirects the gateway allows; returns the final response.
 *
 * @param args - The request, its body, its signal and how a rejection maps.
 * @returns The final response, or the upstream error of a hop or a refused redirect.
 */
export async function sendFollowingRedirects(
  args: ISendFollowingRedirectsArgs,
): Promise<IResult<Response, IUpstreamError>> {
  let url = args.input.url;
  for (let hop = 0; ; hop += 1) {
    const sent = await sendHop(args, url);
    if (!sent.isOk) return sent;
    const response = sent.value;
    const status = response.status;
    if (status < 300 || status > 399) return ok(response);
    // Not read: a redirect's body counts for no limit, so it is not received at all.
    discardBody(response);
    const target = redirectTargetOf(response, url, args.input.url);
    if (target === null || hop >= MAX_REDIRECTS) {
      return err(
        upstreamError({
          code: "upstream_redirect_refused",
          detail: "The upstream server redirected to a target the gateway does not follow.",
          details: { status },
        }),
      );
    }
    target.hash = "";
    url = target;
  }
}
