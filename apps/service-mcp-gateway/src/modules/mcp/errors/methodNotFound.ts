import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { McpError } from "../../../interfaces/McpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/** `404` `-32601`: a method the endpoint does not serve. */
export function methodNotFound(): McpError {
  return mcpError({
    code: mcpErrorCodes.methodNotFound,
    reason: "method_not_found",
    message: "The MCP gateway does not serve this method.",
  });
}
