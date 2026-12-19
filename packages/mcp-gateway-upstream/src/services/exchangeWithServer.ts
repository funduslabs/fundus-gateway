import { randomUUID } from "node:crypto";
import { err, type IResult } from "@fundusstack/core";
import type { ICreateUpstreamClientArgs } from "../interfaces/ICreateUpstreamClientArgs.ts";
import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import type { IExchangeWithServerArgs } from "../interfaces/IExchangeWithServerArgs.ts";
import type { IToolCall } from "../interfaces/IToolCall.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import type { IUpstreamSend } from "../interfaces/IUpstreamSend.ts";
import { buildUpstreamHeaders } from "./buildUpstreamHeaders.ts";
import { checkUpstreamUrl } from "./checkUpstreamUrl.ts";
import { exchangeJsonRpc } from "./exchangeJsonRpc.ts";
import { upstreamError } from "./upstreamError.ts";
import { upstreamLimitsOf } from "./upstreamLimitsOf.ts";

/**
 * The headers of the request: its method, the call's name and `Mcp-Param-*`, the caller's credential and trace.
 *
 * @param args - The request.
 * @returns The headers, or `internal` for a header the gateway must not send.
 */
function headersOf(args: IExchangeWithServerArgs): IResult<Record<string, string>, IUpstreamError> {
  const { call, options } = args;
  return buildUpstreamHeaders({
    method: args.method,
    ...(call === undefined ? {} : { name: call.name }),
    ...(call?.paramHeaders === undefined ? {} : { paramHeaders: call.paramHeaders }),
    ...(options.headers === undefined ? {} : { credentialHeaders: options.headers }),
    ...(options.trace === undefined ? {} : { trace: options.trace }),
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
 * The progress token of a call and where its progress goes.
 *
 * @param call - The tool call, for `tools/call`.
 * @returns `progressToken` and `onProgress`, each when the call has it.
 */
function progressOf(call: IToolCall | undefined): Pick<IExchangeJsonRpcArgs, "progressToken" | "onProgress"> {
  return {
    ...(call?.progressToken === undefined ? {} : { progressToken: call.progressToken }),
    ...(call?.onProgress === undefined ? {} : { onProgress: call.onProgress }),
  };
}

/**
 * Sends one JSON-RPC request of the upstream client to a server: its URL
 * checked, its limits and headers built, cancelled by the caller or when
 * the client is closed.
 *
 * @param args - The client's input, its closing signal, the server, the method and params, the caller's
 *   context, the call and the list's budget.
 * @returns The `result` or JSON-RPC `error` answering the request, or the upstream error of why there is none.
 */
export async function exchangeWithServer(
  args: IExchangeWithServerArgs,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  const { client, server, options, closing } = args;
  const url = checkUpstreamUrl(server.url, client.isHttpAllowed === true);
  if (!url.isOk) return url;
  const limits = upstreamLimitsOf(server, client);
  if (!limits.isOk) return limits;
  const headers = headersOf(args);
  if (!headers.isOk) return headers;
  // Closing the client cancels every request it still runs.
  const signal = options.signal === undefined ? closing : AbortSignal.any([options.signal, closing]);
  return await exchangeJsonRpc({
    url: url.value,
    tenantId: server.tenantId,
    send: sendOf(client, closing),
    headers: headers.value,
    message: { id: randomUUID(), method: args.method, params: args.params },
    limits: limits.value,
    signal,
    ...(args.budget === undefined ? {} : { budget: args.budget }),
    ...progressOf(args.call),
  });
}
