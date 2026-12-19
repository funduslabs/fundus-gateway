import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/** `400` `-32600`: the body is JSON, but not one JSON-RPC request or notification. */
export function invalidMessage(message: string): IMcpError {
  return mcpError({ code: MCP_ERROR_CODES.invalidRequest, reason: "invalid_request", message });
}
