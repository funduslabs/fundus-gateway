import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { FundusError } from "@funduslabs/core";
import { mcpError } from "./mcpError.ts";

/** `400` `-32020`: a protocol header is missing or does not repeat the body (MCP 2026-07-28, ADR 0002 §2.2). */
export function headerMismatch(header: string, message: string): FundusError {
  return mcpError({
    status: 400,
    code: mcpErrorCodes.headerMismatch,
    reason: "header_mismatch",
    message,
    data: { header },
  });
}
