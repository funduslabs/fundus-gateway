import type { IErrorCode } from "@fundusstack/platform-sdk/core";
import type { IMcpError } from "../interfaces/IMcpError.ts";

/**
 * A refusal of the MCP endpoint before a method runs, which the error
 * handler writes as a JSON-RPC error: the HTTP status of the `reason` in
 * the error code registry, the JSON-RPC `code` of `mcpErrorCodes`, the
 * `reason` (repeated in `data.reason`) and further `data`.
 *
 * @param input - The JSON-RPC code, the error code registry's reason, the message and optional further data.
 * @returns The error whose code is the reason and whose `jsonRpc` holds the JSON-RPC code and data.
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
