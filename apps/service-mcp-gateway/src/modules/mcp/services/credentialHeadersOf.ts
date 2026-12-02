import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";

/**
 * Step 2 of the call path (ADR 0017 §2): the credential of the target
 * system as upstream headers, never the client's (ADR 0002 §6.3). A
 * server reached without a credential (`none`) gets none. Until the
 * credentials work (FUN-77) lands, a server that needs one cannot be
 * called: `-31004`, since no connection or secret can be resolved for it.
 */
export async function credentialHeadersOf(
  _context: McpRequestContext,
  call: ToolCallRequest,
): Promise<{ readonly headers: Readonly<Record<string, string>> } | { readonly error: JsonRpcErrorObject }> {
  if (call.tool.credentialMode === "none") return { headers: {} };
  return {
    error: {
      code: mcpErrorCodes.connectionMissing,
      message: `The tool ${call.exposedName} needs a connection to its target system, which the MCP gateway cannot provide yet; ask an administrator.`,
      data: { reason: "connection_missing" },
    },
  };
}
