import { mcpErrorCodes } from "@fundusstack/mcp-gateway-contracts";
import type { FundusError } from "@funduslabs/core";
import { mcpError } from "./mcpError.ts";

/** `400` `-32600`: the body is JSON, but not one JSON-RPC request or notification. */
export function invalidMessage(message: string): FundusError {
  return mcpError({ status: 400, code: mcpErrorCodes.invalidRequest, reason: "invalid_request", message });
}
