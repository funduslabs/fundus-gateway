import { slug } from "@funduslabs/mcp-gateway-contracts";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { tenantOriginOf } from "./tenantOriginOf.ts";

/**
 * The callback URL of OAuth authorizations of a server on the tenant
 * origin (ADR 0025 §2): unique per server, so a callback mixed up between
 * targets is refused. `undefined` when the tenant origin is not known.
 */
export function oauthRedirectUriOf(
  context: Pick<RequestContext, "request" | "config">,
  serverId: string,
): string | undefined {
  const origin = tenantOriginOf(context.config, context.request.headers);
  return origin === undefined
    ? undefined
    : `${origin}/api/${slug}/v1/connection-authorizations/callback/${serverId}`;
}
