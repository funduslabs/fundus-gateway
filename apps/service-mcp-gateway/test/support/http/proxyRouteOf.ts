import { createUuidV7 } from "@fundusstack/core";
import type { GatewayWorld } from "../GatewayWorld.ts";
import { requirePrincipal } from "../requirePrincipal.ts";

/** How a principal's request reaches the gateway through the platform's proxy. */
export interface ProxyRoute {
  /** The proxy's port on 127.0.0.1. */
  readonly port: number;
  /** The `Host` the request names: the tenant's on the real platform. */
  readonly host: string;
  /** The principal's credentials: a bearer token, or the cookies, client address and `Origin` of a browser. */
  readonly headers: Readonly<Record<string, string>>;
}

/** Input of `proxyRouteOf`. */
export interface ProxyRouteInput {
  /** The principal's name in the scenario. */
  readonly name: string;
  readonly method: string;
  /** An application the principal acts through (`act`), by the name of its remembered id; fake platform only. */
  readonly application?: string;
}

/**
 * How a principal of the scenario calls the gateway through the platform's
 * proxy. On the fake platform: its proxy with the principal's bearer
 * token, or one issued for an application. On the real platform
 * (`@platform`): `service-gateway` at the tenant's host, with a user's
 * signed-in session or a service account's access token. Sets `{tenantOrigin}`, the origin the request
 * reaches the platform at.
 */
export function proxyRouteOf(world: GatewayWorld, input: ProxyRouteInput): ProxyRoute {
  const principal = requirePrincipal(world, input.name);
  if (world.isRealPlatform) {
    const realPrincipal = world.realPrincipals.get(principal.id);
    const organization = world.realOrganizations.get(principal.tenantId);
    if (realPrincipal === undefined || organization === undefined)
      throw new Error(`${input.name} is not a principal of the real platform.`);
    if (input.application !== undefined)
      throw new Error("Applications are not set up on the real platform yet.");
    world.values.set("tenantOrigin", `https://${organization.host}`);
    return {
      port: world.environment.platform.stack.publicPort,
      host: organization.host,
      headers: realPrincipal.headersOf(organization.host, input.method),
    };
  }
  const { fakePlatform } = world;
  world.values.set("tenantOrigin", new URL(fakePlatform.url).origin);
  let token = principal.token;
  if (input.application !== undefined) {
    const applicationId = world.values.get(input.application) ?? createUuidV7();
    world.values.set(input.application, applicationId);
    token = fakePlatform.issueAccessToken({ principalId: principal.id, applicationId });
  }
  return {
    port: fakePlatform.port,
    host: new URL(fakePlatform.url).host,
    headers: { authorization: `Bearer ${token}` },
  };
}
