import type { GatewayWorld } from "./GatewayWorld.ts";

/** Fails unless a step names the product under test (`mcp-gateway`). */
export function requireProductSlug(world: GatewayWorld, product: string): void {
  if (product !== world.fakePlatform.productSlug) {
    throw new Error(`The fake platform serves "${world.fakePlatform.productSlug}", not "${product}".`);
  }
}
