import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/**
 * `404` `-32601`: a method the endpoint does not serve.
 *
 * @returns The MCP error with reason `method_not_found`.
 */
export function methodNotFound(): IMcpError {
  return mcpError({
    code: MCP_ERROR_CODES.methodNotFound,
    reason: "method_not_found",
    message: "The MCP gateway does not serve this method.",
  });
}
