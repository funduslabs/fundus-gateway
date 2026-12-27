import { MCP_ERROR_CODES } from "../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpError } from "../interfaces/IMcpError.ts";
import type { ICodedError } from "../interfaces/ICodedError.ts";

/**
 * The JSON-RPC error of a request the MCP endpoint refused:
 * the code and `data` an `McpError` carries, else `-32600` for a refusal
 * (`401`, `406`, `413`, `415`, a `404` of the virtual server) and `-32603`
 * for a server error, whose message says nothing about the cause (it is
 * logged); `data.reason` is the error's code. `thrown` is what the route
 * or a route middleware threw, the `HTTPError` of `toHttpError`; anything
 * else is an internal error and says nothing about itself.
 *
 * @param thrown - What the route or a route middleware threw.
 * @param status - The HTTP status of the error response.
 * @returns The error object with the code, message and `data.reason`.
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
 * The `data` of a thrown `HTTPError`, when it is an object.
 *
 * @param thrown - What the route or a route middleware threw.
 * @returns The `data`, or `undefined` when there is none or it is no object.
 */
function errorDataOf(thrown: unknown): object | undefined {
  if (typeof thrown !== "object" || thrown === null || !("data" in thrown)) return undefined;
  const { data } = thrown;
  return typeof data === "object" && data !== null ? data : undefined;
}

/**
 * The error that `toHttpError` of `@fundusstack/server-sdk/http` keeps as the `data`
 * of an h3 `HTTPError`: an `McpError` of the endpoint, or the
 * `RequestError` of a stack package, such as the `401` of the product
 * authentication.
 */
function codedErrorOf(thrown: unknown): ICodedError | undefined {
  const data = errorDataOf(thrown);
  if (data === undefined || !("code" in data)) return undefined;
  const { code } = data;
  if (typeof code !== "string") return undefined;
  const jsonRpc = "jsonRpc" in data ? jsonRpcOf(data.jsonRpc) : undefined;
  return {
    code,
    detail: "detail" in data && typeof data.detail === "string" ? data.detail : "",
    ...(jsonRpc === undefined ? {} : { jsonRpc }),
  };
}

/**
 * The JSON-RPC code and further `data` an `McpError` carries.
 * @param value - The `jsonRpc` member of the error.
 * @returns Its code and `data`, or `undefined` when it has no numeric code.
 */
function jsonRpcOf(value: unknown): IMcpError["jsonRpc"] | undefined {
  if (typeof value !== "object" || value === null || !("code" in value)) return undefined;
  const { code } = value;
  if (typeof code !== "number") return undefined;
  if (!("data" in value) || typeof value.data !== "object" || value.data === null) return { code };
  return { code, data: { ...value.data } };
}
