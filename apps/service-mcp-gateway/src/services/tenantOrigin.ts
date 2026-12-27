import { toHttpError } from "@fundusstack/server-sdk/http";
import type { Middleware } from "nitro/h3";
import { checkTenantOrigin } from "./checkTenantOrigin.ts";

/**
 * Route middleware of the MCP endpoint right after the product
 * authentication: an `Origin` other than the tenant origin is `403`
 * before anything else about the request is looked at. It returns the
 * error, which h3 answers like a thrown one.
 *
 * @returns The middleware, which answers `403` `origin_forbidden` or passes the request on.
 */
export function tenantOrigin(): Middleware {
  return (event, next) => {
    const checked = checkTenantOrigin(event.req.headers);
    if (!checked.isOk) return toHttpError(checked.error);
    return next();
  };
}
