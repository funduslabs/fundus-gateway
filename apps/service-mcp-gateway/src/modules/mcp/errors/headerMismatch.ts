import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/** `400` `-32020`: a protocol header is missing or does not repeat the body (MCP 2026-07-28). */
export function headerMismatch(header: string, message: string): IMcpError {
  return mcpError({
    code: MCP_ERROR_CODES.headerMismatch,
    reason: "header_mismatch",
    message,
    data: { header },
  });
}
