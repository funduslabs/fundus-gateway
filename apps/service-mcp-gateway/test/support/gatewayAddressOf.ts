import type { GatewayWorld } from "./GatewayWorld.ts";

/**
 * The public address of the gateway's API as a person's browser reaches it:
 * the fake platform's one address, or at the real platform the address of a
 * tenant, the scenario's first one without `tenantId`.
 */
export function gatewayAddressOf(world: GatewayWorld, tenantId?: string): string {
  if (!world.isRealPlatform) return `${world.fakePlatform.url}/api/${world.fakePlatform.productSlug}`;
  const [first] = world.realOrganizations.values();
  const organization = tenantId === undefined ? first : world.realOrganizations.get(tenantId);
  if (organization === undefined) throw new Error("The scenario has no tenant at the real platform.");
  return `https://${organization.host}/api/mcp-gateway`;
}
