import type { GatewayWorld } from "./GatewayWorld.ts";
import type { RealOrganization } from "./interfaces/RealPlatform.ts";
import { requireOrganization } from "./requireOrganization.ts";

/** A named organisation of the scenario at the real platform; fails for one of the fake platform. */
export function requireRealOrganization(world: GatewayWorld, name: string): RealOrganization {
  const organization = world.realOrganizations.get(requireOrganization(world, name).tenantId);
  if (organization === undefined)
    throw new Error(`${name} is not a tenant of the real platform: tag the scenario @platform.`);
  return organization;
}
