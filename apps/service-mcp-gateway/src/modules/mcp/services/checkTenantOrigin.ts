import { err, type IResult, ok } from "@fundusstack/core";
import { mcpErrorCodes } from "../constants/mcpErrorCodes.ts";
import type { McpError } from "../interfaces/McpError.ts";
import { forwardedOriginOf } from "../../../services/forwardedOriginOf.ts";
import { mcpError } from "../errors/mcpError.ts";

/**
 * MCP requires the server to validate `Origin` (`403` when it is present
 * and invalid); the gateway does so as defence in depth next to the
 * platform proxy. The tenant origin is the one the
 * platform proxy forwarded the request from (`X-Forwarded-Proto`,
 * `X-Forwarded-Host`, which it always sets); without them no `Origin` is
 * accepted.
 */
export function checkTenantOrigin(headers: Headers): IResult<void, McpError> {
  const origin = headers.get("origin");
  if (origin === null) return ok(undefined);
  const tenantOrigin = forwardedOriginOf(headers);
  // The whole header must be the serialised tenant origin: no path, no second value.
  if (tenantOrigin !== undefined && origin.toLowerCase() === tenantOrigin) return ok(undefined);
  return err(
    mcpError({
      code: mcpErrorCodes.invalidRequest,
      reason: "origin_forbidden",
      message: "Origin is not the origin of the tenant.",
    }),
  );
}
