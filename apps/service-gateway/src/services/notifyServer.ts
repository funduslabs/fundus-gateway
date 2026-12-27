import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IExchangeWithServerArgs } from "../interfaces/IExchangeWithServerArgs.ts";
import type { ILegacyHeaders } from "../interfaces/ILegacyHeaders.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import { discardBody } from "./discardBody.ts";
import { sendFollowingRedirects } from "./sendFollowingRedirects.ts";
import { serverRequestOf } from "./serverRequestOf.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/**
 * Sends one JSON-RPC notification of the upstream client to a legacy
 * server, with the redirects, limits and cancellation of a request; the
 * server must accept it with a `2xx`, whose body is not read.
 *
 * @param args - The client's input, its closing signal, the server, the method and params, the caller's context.
 * @param legacy - The legacy server's version and session.
 * @returns Nothing, or the upstream error of why the server did not accept the notification.
 */
export async function notifyServer(
  args: IExchangeWithServerArgs,
  legacy: ILegacyHeaders,
): Promise<IResult<undefined, IUpstreamError>> {
  const request = serverRequestOf(args, legacy);
  if (!request.isOk) return request;
  const timeout = AbortSignal.timeout(request.value.limits.timeoutMs);
  const signal = AbortSignal.any([timeout, request.value.signal]);
  const body = JSON.stringify({ jsonrpc: "2.0", method: args.method, params: args.params });
  const fail = (error: unknown): IUpstreamError =>
    upstreamError({
      code: request.value.signal.aborted
        ? "upstream_cancelled"
        : timeout.aborted
          ? "upstream_timed_out"
          : "upstream_unreachable",
      detail: "The upstream server did not accept the notification.",
      cause: error,
    });
  const response = await sendFollowingRedirects({ input: request.value, body, signal, fail });
  if (!response.isOk) return response;
  discardBody(response.value);
  const { status } = response.value;
  if (status >= 200 && status <= 299) return ok(undefined);
  return err(
    upstreamError({
      code: "upstream_http_error",
      detail: `The upstream server answered with HTTP ${status}.`,
      details: { status },
    }),
  );
}
