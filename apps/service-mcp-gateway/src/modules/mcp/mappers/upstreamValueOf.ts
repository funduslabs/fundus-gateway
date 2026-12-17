import { FundusError, type IResult } from "@fundusstack/core";
import type { UpstreamError } from "@fundusstack/mcp-gateway-upstream";

/**
 * The value of a result of the upstream client, or its error thrown as the
 * `FundusError` the client threw before it returned results: same code,
 * message, status, details and cause. `upstreamFailureOf` reads it. Goes
 * once the MCP endpoint returns results itself (FUN-261).
 * @param result - The result of the upstream client.
 * @returns Its value.
 */
export function upstreamValueOf<TValue>(result: IResult<TValue, UpstreamError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail, status, details, cause } = result.error;
  throw new FundusError(code, detail, {
    status,
    ...(details === undefined ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  });
}
