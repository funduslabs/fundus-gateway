import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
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
  const proto = headers.get("x-forwarded-proto");
  const host = headers.get("x-forwarded-host");
  const tenantOrigin = proto === null || host === null ? undefined : originOf(`${proto}://${host}`);
  // The whole header must be the serialised tenant origin: no path, no second value.
  if (tenantOrigin !== undefined && origin.toLowerCase() === tenantOrigin) return;
  throw mcpError({
    status: 403,
    code: mcpErrorCodes.invalidRequest,
    reason: "origin_forbidden",
    message: "Origin is not the origin of the tenant.",
  });
}

/** The serialised origin of a URL, or `undefined` when it is none (`null`, malformed). */
function originOf(value: string): string | undefined {
  if (!URL.canParse(value)) return undefined;
  const { origin } = new URL(value);
  return origin === "null" ? undefined : origin;
}
