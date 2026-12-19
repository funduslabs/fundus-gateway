import { mcpErrorCodes } from "../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpError } from "../interfaces/McpError.ts";

/** The parts of the `RequestError` behind an `HTTPError` that the JSON-RPC error repeats. */
type CodedError = Pick<McpError, "code" | "detail"> & { readonly jsonRpc?: McpError["jsonRpc"] };

/**
 * The JSON-RPC error of a request the MCP endpoint refused:
 * the code and `data` an `McpError` carries, else `-32600` for a refusal
 * (`401`, `406`, `413`, `415`, a `404` of the virtual server) and `-32603`
 * for a server error, whose message says nothing about the cause (it is
 * logged); `data.reason` is the error's code. `thrown` is what the route
 * or a route middleware threw, the `HTTPError` of `toHttpError`; anything
 * else is an internal error and says nothing about itself.
 */
export function jsonRpcErrorOf(thrown: unknown, status: number): JsonRpcErrorObject {
  const error = codedErrorOf(thrown);
  if (error === undefined || status >= 500) {
    return {
      code: mcpErrorCodes.internalError,
      message: "The MCP gateway could not answer; try again later.",
      data: { reason: error?.code ?? "internal" },
    };
  }
  return {
    code: error.jsonRpc?.code ?? mcpErrorCodes.invalidRequest,
    message: error.detail,
    data: { reason: error.code, ...error.jsonRpc?.data },
  };
}

/**
 * The error that `toHttpError` of `@fundusstack/server` keeps as the `data`
 * of an h3 `HTTPError`: an `McpError` of the endpoint, or the
 * `RequestError` of a stack package, such as the `401` of the product
 * authentication.
 */
function codedErrorOf(thrown: unknown): CodedError | undefined {
  const data = (thrown as { readonly data?: unknown } | null | undefined)?.data;
  if (typeof data !== "object" || data === null) return undefined;
  const { code, detail, jsonRpc } = data as {
    readonly code?: unknown;
    readonly detail?: unknown;
    readonly jsonRpc?: McpError["jsonRpc"];
  };
  if (typeof code !== "string") return undefined;
  return {
    code: code as McpError["code"],
    detail: typeof detail === "string" ? detail : "",
    ...(jsonRpc === undefined ? {} : { jsonRpc }),
  };
}
