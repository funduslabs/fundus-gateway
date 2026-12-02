import { type FundusError, isFundusError } from "@funduslabs/core";
import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";

/**
 * The JSON-RPC error of a request the MCP endpoint refused (ADR 0002 §1.4):
 * the code and `data` an `mcpError` carries, else `-32600` for a refusal
 * (`401`, `406`, `413`, `415`, a `404` of the virtual server) and `-32603`
 * for a server error, whose message says nothing about the cause (it is
 * logged); `data.reason` is the `FundusError` code. `thrown` is
 * what the route threw, possibly wrapped by h3; anything but a
 * `FundusError` is an internal error and says nothing about itself.
 */
export function jsonRpcErrorOf(thrown: unknown, status: number): JsonRpcErrorObject {
  const error = fundusErrorOf(thrown);
  if (error === undefined || status >= 500) {
    return {
      code: mcpErrorCodes.internalError,
      message: "The MCP gateway could not answer; try again later.",
      data: { reason: error?.code ?? "internal" },
    };
  }
  const jsonRpc = error.details?.["jsonRpc"] as
    | { readonly code: number; readonly data?: Readonly<Record<string, unknown>> }
    | undefined;
  return {
    code: jsonRpc?.code ?? mcpErrorCodes.invalidRequest,
    message: error.message,
    data: { reason: error.code, ...jsonRpc?.data },
  };
}

/**
 * The `FundusError` behind a thrown value: itself, or the one an h3
 * `HTTPError` wraps, as its `cause` or, when `handOverErrors` wrapped it,
 * as the `cause` of its details object.
 */
function fundusErrorOf(thrown: unknown): FundusError | undefined {
  let candidate = thrown;
  for (let depth = 0; depth < 3 && typeof candidate === "object" && candidate !== null; depth += 1) {
    if (isFundusError(candidate)) return candidate;
    candidate = (candidate as { readonly cause?: unknown }).cause;
  }
  return undefined;
}
