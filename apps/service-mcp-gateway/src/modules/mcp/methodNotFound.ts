import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { FundusError } from "@funduslabs/core";
import { mcpError } from "./mcpError.ts";

/** `404` `-32601`: a method the endpoint does not serve (ADR 0002 §2.5). */
export function methodNotFound(): FundusError {
  return mcpError({
    status: 404,
    code: mcpErrorCodes.methodNotFound,
    reason: "method_not_found",
    message: "The MCP gateway does not serve this method.",
  });
}
