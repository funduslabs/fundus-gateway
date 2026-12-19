import { MCP_ERROR_CODES } from "../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpError } from "../interfaces/IMcpError.ts";

/** The parts of the `RequestError` behind an `HTTPError` that the JSON-RPC error repeats. */
type ICodedError = Pick<IMcpError, "code" | "detail"> & { readonly jsonRpc?: IMcpError["jsonRpc"] };

/**
 * The JSON-RPC error of a request the MCP endpoint refused:
 * the code and `data` an `McpError` carries, else `-32600` for a refusal
 * (`401`, `406`, `413`, `415`, a `404` of the virtual server) and `-32603`
 * for a server error, whose message says nothing about the cause (it is
 * logged); `data.reason` is the error's code. `thrown` is what the route
 * or a route middleware threw, the `HTTPError` of `toHttpError`; anything
 * else is an internal error and says nothing about itself.
 */
export function jsonRpcErrorOf(thrown: unknown, status: number): IJsonRpcErrorObject {
  const error = codedErrorOf(thrown);
  if (error === undefined || status >= 500) {
    return {
      code: MCP_ERROR_CODES.internalError,
      message: "The MCP gateway could not answer; try again later.",
      data: { reason: error?.code ?? "internal" },
    };
  }
  return {
    code: error.jsonRpc?.code ?? MCP_ERROR_CODES.invalidRequest,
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
function codedErrorOf(thrown: unknown): ICodedError | undefined {
  const data = (thrown as { readonly data?: unknown } | null | undefined)?.data;
  if (typeof data !== "object" || data === null) return undefined;
  const { code, detail, jsonRpc } = data as {
    readonly code?: unknown;
    readonly detail?: unknown;
    readonly jsonRpc?: IMcpError["jsonRpc"];
  };
  if (typeof code !== "string") return undefined;
  return {
    code: code as IMcpError["code"],
    detail: typeof detail === "string" ? detail : "",
    ...(jsonRpc === undefined ? {} : { jsonRpc }),
  };
}
