import type { IFakeOrganization } from "@fundusstack/testing-sdk/fakes";
import type { GatewayWorld } from "./GatewayWorld.ts";

/** The organisation a scenario created under that name; fails for an unknown name. */
export function requireOrganization(world: GatewayWorld, name: string): IFakeOrganization {
  const organization = world.organizations.get(name);
  if (organization === undefined) throw new Error(`No organization "${name}" in this scenario.`);
  return organization;
}
