import { SLUG } from "@fundusstack/gateway-sdk/contracts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { tenantOriginOf } from "./tenantOriginOf.ts";

/**
 * The callback URL of OAuth authorizations of a server on the tenant
 * origin: unique per server, so a callback mixed up between
 * targets is refused. `undefined` when the tenant origin is not known.
 *
 * @param context - The request, whose forwarded headers name the tenant origin, and the configuration.
 * @param serverId - The ID of the server the authorization is for.
 * @returns The callback URL, or `undefined` without a tenant origin.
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
