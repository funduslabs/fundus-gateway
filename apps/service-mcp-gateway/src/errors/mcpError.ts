import type { IErrorCode } from "@fundusstack/core";
import type { IMcpError } from "../interfaces/IMcpError.ts";

/**
 * A refusal of the MCP endpoint before a method runs, which the error
 * handler writes as a JSON-RPC error: the HTTP status of the `reason` in
 * the error code registry, the JSON-RPC `code` of `mcpErrorCodes`, the
 * `reason` (repeated in `data.reason`) and further `data`.
 */
export function mcpError(input: {
  readonly code: number;
  readonly reason: IErrorCode;
  readonly message: string;
  readonly data?: Readonly<Record<string, unknown>>;
}): IMcpError {
  return {
    code: input.reason,
    detail: input.message,
    jsonRpc: { code: input.code, ...(input.data === undefined ? {} : { data: input.data }) },
  };
}
