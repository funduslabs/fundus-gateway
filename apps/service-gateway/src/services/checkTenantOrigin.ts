import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { MCP_ERROR_CODES } from "../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../interfaces/IMcpError.ts";
import { forwardedOriginOf } from "./forwardedOriginOf.ts";
import { mcpError } from "../errors/mcpError.ts";

/**
 * MCP requires the server to validate `Origin` (`403` when it is present
 * and invalid); the gateway does so as defence in depth next to the
 * platform proxy. The tenant origin is the one the
 * platform proxy forwarded the request from (`X-Forwarded-Proto`,
 * `X-Forwarded-Host`, which it always sets); without them no `Origin` is
 * accepted.
 *
 * @param headers - The headers of the MCP request.
 * @returns Ok without an `Origin` or with the tenant origin, an `origin_forbidden` MCP error otherwise.
 */
export function checkTenantOrigin(headers: Headers): IResult<void, IMcpError> {
  const origin = headers.get("origin");
  if (origin === null) return ok(undefined);
  const tenantOrigin = forwardedOriginOf(headers);
  // The whole header must be the serialised tenant origin: no path, no second value.
  if (tenantOrigin !== undefined && origin.toLowerCase() === tenantOrigin) return ok(undefined);
  return err(
    mcpError({
      code: MCP_ERROR_CODES.invalidRequest,
      reason: "origin_forbidden",
      message: "Origin is not the origin of the tenant.",
    }),
  );
}
