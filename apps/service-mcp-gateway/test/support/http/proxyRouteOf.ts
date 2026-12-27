import { createUuidV7 } from "@fundusstack/platform-sdk/core";
import type { IReceivedResponse, ISendHttpRequestArgs } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../GatewayWorld.ts";
import { requirePrincipal } from "../requirePrincipal.ts";
import { realProxyRouteOf } from "./realProxyRouteOf.ts";

/** How a principal's request reaches the gateway through the platform's proxy. */
export interface ProxyRoute {
  /** The proxy's port on 127.0.0.1. */
  readonly port: number;
  /** The `Host` the request names: the tenant's on the real platform. */
  readonly host: string;
  /** The principal's credentials: a bearer token, or the cookies, client address and `Origin` of a browser. */
  readonly headers: Readonly<Record<string, string>>;
  /** How the request is sent when it does not go through the proxy: in the name of an invented person of a demo. */
  readonly send?: (request: ISendHttpRequestArgs, holdBack?: Promise<void>) => Promise<IReceivedResponse>;
}

/** Input of `proxyRouteOf`. */
export interface ProxyRouteInput {
  /** The principal's name in the scenario. */
  readonly name: string;
  readonly method: string;
  /** An application the principal acts through, by the name of its remembered id. */
  readonly application?: string;
}

/**
 * How a principal of the scenario calls the gateway through the platform's
 * proxy. On the fake platform: its proxy with the principal's bearer
 * token, or one issued for an application. On the real platform
 * (`@platform`): `service-gateway` at the tenant's host
 * (`realProxyRouteOf`). Sets `{tenantOrigin}`, the origin the request
 * reaches the platform at.
 */
export async function proxyRouteOf(world: GatewayWorld, input: ProxyRouteInput): Promise<ProxyRoute> {
  if (world.isRealPlatform) return realProxyRouteOf(world, input);
  const principal = requirePrincipal(world, input.name);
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
