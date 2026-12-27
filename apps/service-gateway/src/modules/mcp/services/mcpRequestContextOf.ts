import type { z } from "zod";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IJsonRpcId } from "../../../interfaces/IJsonRpcId.ts";
import type { IVirtualServerResource } from "../../../interfaces/IVirtualServerResource.ts";
import { META_KEYS } from "../constants/META_KEYS.ts";
import type { IMcpHeaders } from "../interfaces/IMcpHeaders.ts";
import type { IMcpMessage } from "../interfaces/IMcpMessage.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { requestMetaSchema } from "../schemas/requestMetaSchema.ts";

/**
 * The context the method's handler gets.
 *
 * @param context - The request's context with the caller.
 * @param input - The request's id, protocol headers, parsed message, `_meta`, body size and virtual server.
 * @returns The MCP request's context.
 */
export function mcpRequestContextOf(
  context: IRequestContext,
  input: {
    readonly id: IJsonRpcId;
    readonly headers: IMcpHeaders;
    readonly message: IMcpMessage;
    readonly meta: z.infer<typeof requestMetaSchema>;
    readonly requestBytes: number;
    readonly virtualServer: IVirtualServerResource;
  },
): IMcpRequestContext {
  const { headers, message, meta } = input;
  const clientInfo = meta[META_KEYS.clientInfo];
  return {
    ...context,
    virtualServer: input.virtualServer,
    message: { id: input.id, method: message.method, params: message.params },
    client: {
      ...(context.caller.actingClientId === undefined
        ? {}
        : { applicationId: context.caller.actingClientId }),
      ...(clientInfo === undefined ? {} : { info: clientInfo }),
      capabilities: meta[META_KEYS.clientCapabilities],
    },
    protocolVersion: headers.protocolVersion,
    paramHeaders: headers.params,
    requestBytes: input.requestBytes,
  };
}
