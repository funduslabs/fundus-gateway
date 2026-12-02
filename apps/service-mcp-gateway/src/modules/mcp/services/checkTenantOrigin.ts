import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { forwardedOriginOf } from "../../../shared/http/forwardedOriginOf.ts";
import { mcpError } from "../mcpError.ts";

/**
 * MCP requires the server to validate `Origin` (`403` when it is present
 * and invalid); the gateway does so as defence in depth next to the
 * platform proxy (ADR 0002 §1.5). The tenant origin is the one the
 * platform proxy forwarded the request from (`X-Forwarded-Proto`,
 * `X-Forwarded-Host`, which it always sets); without them no `Origin` is
 * accepted.
 */
export function checkTenantOrigin(headers: Headers): void {
  const origin = headers.get("origin");
  if (origin === null) return;
  const tenantOrigin = forwardedOriginOf(headers);
  // The whole header must be the serialised tenant origin: no path, no second value.
  if (tenantOrigin !== undefined && origin.toLowerCase() === tenantOrigin) return;
  throw mcpError({
    status: 403,
    code: mcpErrorCodes.invalidRequest,
    reason: "origin_forbidden",
    message: "Origin is not the origin of the tenant.",
  });
}
