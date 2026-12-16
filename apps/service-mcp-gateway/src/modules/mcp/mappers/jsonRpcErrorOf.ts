import { type FundusError, isFundusError } from "@fundusstack/core";
import { mcpErrorCodes } from "../mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";

/**
 * The JSON-RPC error of a request the MCP endpoint refused:
 * the code and `data` an `mcpError` carries, else `-32600` for a refusal
 * (`401`, `406`, `413`, `415`, a `404` of the virtual server) and `-32603`
 * for a server error, whose message says nothing about the cause (it is
 * logged); `data.reason` is the `FundusError` code. `thrown` is
 * what the route threw, possibly wrapped by h3; anything but a
 * `FundusError` is an internal error and says nothing about itself.
 */
export function jsonRpcErrorOf(thrown: unknown, status: number): JsonRpcErrorObject {
  const error = fundusErrorOf(thrown);
  const refusal = error === undefined ? stackErrorOf(thrown) : undefined;
  if ((error === undefined && refusal === undefined) || status >= 500) {
    return {
      code: mcpErrorCodes.internalError,
      message: "The MCP gateway could not answer; try again later.",
      data: { reason: error?.code ?? refusal?.code ?? "internal" },
    };
  }
  if (error === undefined) {
    // A refusal of a stack package (`toHttpError`), such as the `401` of the product authentication.
    return {
      code: mcpErrorCodes.invalidRequest,
      message: refusal?.detail ?? "",
      data: { reason: refusal?.code ?? "internal" },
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

/**
 * The `IError` behind an h3 `HTTPError` that `toHttpError` of
 * `@fundusstack/server` made from a stack package's result: its `data`.
 */
function stackErrorOf(thrown: unknown): { readonly code: string; readonly detail: string } | undefined {
  const data = (thrown as { readonly data?: unknown } | null | undefined)?.data;
  if (typeof data !== "object" || data === null) return undefined;
  const { code, detail } = data as { readonly code?: unknown; readonly detail?: unknown };
  return typeof code === "string" ? { code, detail: typeof detail === "string" ? detail : "" } : undefined;
}
