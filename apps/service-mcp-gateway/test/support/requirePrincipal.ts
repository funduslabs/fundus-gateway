import type { FakePrincipal } from "@funduslabs/testing";
import type { GatewayWorld } from "./GatewayWorld.ts";

/** The principal a scenario created under that name; fails for an unknown name. */
export function requirePrincipal(world: GatewayWorld, name: string): FakePrincipal {
  const principal = world.principals.get(name);
  if (principal === undefined) throw new Error(`No principal "${name}" in this scenario.`);
  return principal;
}
