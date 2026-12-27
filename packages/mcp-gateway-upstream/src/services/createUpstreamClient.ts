import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { checkLimits } from "./checkLimits.ts";
import { createEraRouter } from "./createEraRouter.ts";
import { listUpstreamTools } from "./listUpstreamTools.ts";
import { upstreamMetaOf } from "./upstreamMetaOf.ts";
import type { IClientInfo } from "../interfaces/IClientInfo.ts";
import type { IToolCall } from "../interfaces/IToolCall.ts";
import type { IUpstreamClient } from "../interfaces/IUpstreamClient.ts";
import type { ICreateUpstreamClientArgs } from "../interfaces/ICreateUpstreamClientArgs.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";

/**
 * The `params` of a `tools/call`.
 *
 * @param call - The tool call.
 * @param clientInfo - The gateway's `clientInfo`.
 * @returns The name, the arguments, the request state, the input responses and the `_meta` of the call.
 */
function toolCallParamsOf(call: IToolCall, clientInfo: IClientInfo): Record<string, unknown> {
  return {
    name: call.name,
    ...(call.arguments === undefined ? {} : { arguments: call.arguments }),
    ...(call.requestState === undefined ? {} : { requestState: call.requestState }),
    ...(call.inputResponses === undefined ? {} : { inputResponses: call.inputResponses }),
    _meta: upstreamMetaOf(clientInfo, call),
  };
}

/**
 * The gateway's client for upstream MCP servers: MCP 2026-07-28 over
 * Streamable HTTP to remote servers, and a legacy version
 * (`LEGACY_PROTOCOL_VERSIONS`) with an `initialize` handshake and sessions
 * to a server that does not speak 2026-07-28 (`createEraRouter`). Every request is
 * built from its input, never copied from a client's request, and sent with
 * `input.send`, in the service through the way out of `service-gateway`,
 * which checks the address it connects to for the server's tenant.
 * Defaults or maxima that are not positive or that a timer cannot hold are
 * `internal`.
 *
 * @param input - The sender of every request, the gateway's `clientInfo`, the default and maximum limits and
 *   whether plain `http` upstream URLs are allowed.
 * @returns The client, or `internal` for defaults or maxima it cannot use.
 */
export function createUpstreamClient(
  input: ICreateUpstreamClientArgs,
): IResult<IUpstreamClient, IUpstreamError> {
  const maxPages = input.maxPages ?? 100;
  for (const limits of [input.defaults, input.maxima]) {
    const checked = checkLimits(limits);
    if (!checked.isOk) return checked;
  }
  const closing = new AbortController();
  const exchange = createEraRouter();
  return ok({
    async listTools(server, options = {}) {
      return await listUpstreamTools({
        client: input,
        closing: closing.signal,
        exchange,
        maxPages,
        server,
        options,
      });
    },

    async callTool(server, call, options = {}) {
      const params = toolCallParamsOf(call, input.clientInfo);
      return await exchange({
        client: input,
        closing: closing.signal,
        server,
        method: "tools/call",
        params,
        options,
        call,
      });
    },

    close() {
      closing.abort(new Error("The upstream client is closed."));
    },
  });
}
