import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { forwardedOriginOf } from "./forwardedOriginOf.ts";

/**
 * The origin clients reach the caller's tenant at, the same one the
 * platform names as its OAuth issuer and resource (`tenantIssuerOf` of
 * service-platform): in `single` mode the origin of `platform.baseUrl`,
 * whatever scheme a TLS-terminating ingress left the platform with; in
 * `multi` mode the tenant origin the platform proxy forwarded, which it
 * builds from the URL it served. `undefined` without one.
 */
export function tenantOriginOf(config: GatewayConfig, headers: Headers): string | undefined {
  if (config.platform.tenancy === "single") return new URL(config.platform.baseUrl).origin;
  return forwardedOriginOf(headers);
}
