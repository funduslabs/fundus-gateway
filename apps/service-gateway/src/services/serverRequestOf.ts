import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { ICreateUpstreamClientArgs } from "../interfaces/ICreateUpstreamClientArgs.ts";
import type { IExchangeWithServerArgs } from "../interfaces/IExchangeWithServerArgs.ts";
import type { ILegacyHeaders } from "../interfaces/ILegacyHeaders.ts";
import type { IServerRequest } from "../interfaces/IServerRequest.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamSend } from "../interfaces/IUpstreamSend.ts";
import { buildUpstreamHeaders } from "./buildUpstreamHeaders.ts";
import { checkUpstreamUrl } from "./checkUpstreamUrl.ts";
import { upstreamError } from "../errors/upstreamError.ts";
import { upstreamLimitsOf } from "./upstreamLimitsOf.ts";

/**
 * The headers of the request: its method, the call's name and `Mcp-Param-*`, the caller's credential and trace.
 *
 * @param args - The request.
 * @param legacy - A legacy server's version and session, for a request to one.
 * @returns The headers, or `internal` for a header the gateway must not send.
 */
function headersOf(
  args: IExchangeWithServerArgs,
  legacy: ILegacyHeaders | undefined,
): IResult<Record<string, string>, IUpstreamError> {
  const { call, options } = args;
  return buildUpstreamHeaders({
    method: args.method,
    ...(call === undefined ? {} : { name: call.name }),
    ...(call?.paramHeaders === undefined ? {} : { paramHeaders: call.paramHeaders }),
    ...(options.headers === undefined ? {} : { credentialHeaders: options.headers }),
    ...(options.trace === undefined ? {} : { trace: options.trace }),
    ...(legacy === undefined ? {} : { legacy }),
  });
}

/**
 * The client's sender, which refuses once the client is closed.
 *
 * @param client - The client's input, whose sender sends the request.
 * @param closing - Aborted when the client is closed.
 * @returns The sender of the request.
 */
function sendOf(client: ICreateUpstreamClientArgs, closing: AbortSignal): IUpstreamSend {
  return async (request) => {
    if (closing.aborted) {
      return err(upstreamError({ code: "upstream_cancelled", detail: "The upstream client is closed." }));
    }
    return await client.send(request);
  };
}

/**
 * A request of the upstream client to a server, ready to send: its URL
 * checked, its limits and headers built, cancelled by the caller or when
 * the client is closed.
 *
 * @param args - The client's input, its closing signal, the server, the method and the caller's context.
 * @param legacy - A legacy server's version and session, for a request to one.
 * @returns The request, or the upstream error of a URL, limit or header the gateway must not use.
 */
export function serverRequestOf(
  args: IExchangeWithServerArgs,
  legacy?: ILegacyHeaders,
): IResult<IServerRequest, IUpstreamError> {
  const { client, server, options, closing } = args;
  const url = checkUpstreamUrl(server.url, client.isHttpAllowed === true);
  if (!url.isOk) return url;
  const limits = upstreamLimitsOf(server, client);
  if (!limits.isOk) return limits;
  const headers = headersOf(args, legacy);
  if (!headers.isOk) return headers;
  return ok({
    url: url.value,
    tenantId: server.tenantId,
    send: sendOf(client, closing),
    headers: headers.value,
    limits: limits.value,
    // Closing the client cancels every request it still runs.
    signal: options.signal === undefined ? closing : AbortSignal.any([options.signal, closing]),
  });
}
