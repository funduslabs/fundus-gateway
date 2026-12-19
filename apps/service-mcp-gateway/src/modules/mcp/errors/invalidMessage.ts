import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { McpError } from "../../../interfaces/McpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/** `400` `-32600`: the body is JSON, but not one JSON-RPC request or notification. */
export function invalidMessage(message: string): McpError {
  return mcpError({ code: mcpErrorCodes.invalidRequest, reason: "invalid_request", message });
}
