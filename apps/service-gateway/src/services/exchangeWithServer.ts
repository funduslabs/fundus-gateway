import { randomUUID } from "node:crypto";
import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IExchangeAnswer } from "../interfaces/IExchangeAnswer.ts";
import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import type { IExchangeWithServerArgs } from "../interfaces/IExchangeWithServerArgs.ts";
import type { ILegacyHeaders } from "../interfaces/ILegacyHeaders.ts";
import type { IToolCall } from "../interfaces/IToolCall.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import { exchangeJsonRpc } from "./exchangeJsonRpc.ts";
import { serverRequestOf } from "./serverRequestOf.ts";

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
 * the client is closed. Without `legacy` it is a request of MCP
 * 2026-07-28; with it, one in a legacy server's version and session.
 *
 * @param args - The client's input, its closing signal, the server, the method and params, the caller's
 *   context, the call and the list's budget.
 * @param legacy - A legacy server's version and session, for a request to one.
 * @returns The `result` or JSON-RPC `error` answering the request with its HTTP status and session, or the
 *   upstream error of why there is none.
 */
export async function exchangeWithServer(
  args: IExchangeWithServerArgs,
  legacy?: ILegacyHeaders,
): Promise<IResult<IExchangeAnswer, IUpstreamError>> {
  const request = serverRequestOf(args, legacy);
  if (!request.isOk) return request;
  return await exchangeJsonRpc({
    ...request.value,
    message: { id: randomUUID(), method: args.method, params: args.params },
    ...(args.budget === undefined ? {} : { budget: args.budget }),
    ...progressOf(args.call),
  });
}
