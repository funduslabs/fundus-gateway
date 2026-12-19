import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { tenantOriginOf } from "./tenantOriginOf.ts";

/**
 * The callback URL of OAuth authorizations of a server on the tenant
 * origin: unique per server, so a callback mixed up between
 * targets is refused. `undefined` when the tenant origin is not known.
 */
export function oauthRedirectUriOf(
  context: Pick<IRequestContext, "request" | "config">,
  serverId: string,
): string | undefined {
  const origin = tenantOriginOf(context.request.headers);
  return origin === undefined
    ? undefined
    : `${origin}/api/${SLUG}/v1/connection-authorizations/callback/${serverId}`;
}
