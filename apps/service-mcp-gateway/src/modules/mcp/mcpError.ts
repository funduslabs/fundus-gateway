import { FundusError, type IErrorCode } from "@fundusstack/core";

/**
 * A refusal of the MCP endpoint before a method runs, which the error
 * handler writes as a JSON-RPC error: the HTTP `status`,
 * the JSON-RPC `code` of `mcpErrorCodes`, the `reason` (the `FundusError`
 * code, repeated in `data.reason`) and further `data`.
 */
export function mcpError(input: {
  readonly status: number;
  readonly code: number;
  readonly reason: IErrorCode;
  readonly message: string;
  readonly data?: Readonly<Record<string, unknown>>;
}): FundusError {
  return new FundusError(input.reason, input.message, {
    status: input.status,
    details: { jsonRpc: { code: input.code, ...(input.data === undefined ? {} : { data: input.data }) } },
  });
}
