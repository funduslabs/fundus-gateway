import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { McpError } from "../../../interfaces/McpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/** `400` `-32020`: a protocol header is missing or does not repeat the body (MCP 2026-07-28). */
export function headerMismatch(header: string, message: string): McpError {
  return mcpError({
    code: mcpErrorCodes.headerMismatch,
    reason: "header_mismatch",
    message,
    data: { header },
  });
}
