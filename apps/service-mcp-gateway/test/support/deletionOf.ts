import type { IFakeDeletionEventType, IDeletionEventOfArgs } from "@fundusstack/testing";
import type { GatewayWorld } from "./GatewayWorld.ts";
import { requireOrganization } from "./requireOrganization.ts";

/** The deletion events by what a step calls them. */
const DELETIONS: Readonly<Record<string, IFakeDeletionEventType>> = {
  "the tenant": "platform.tenant.purge_due",
  "the gateway's data": "platform.product.purge_due",
};

/**
 * The deletion a step names, as the fake platform knows it: of `the tenant`
 * (`platform.tenant.purge_due`) or of `the gateway's data`
 * (`platform.product.purge_due`) of a named organisation.
 */
export function deletionOf(world: GatewayWorld, what: string, organization: string): IDeletionEventOfArgs {
  const eventType = DELETIONS[what];
  if (eventType === undefined) throw new Error(`Unknown deletion "${what}".`);
  return { tenantId: requireOrganization(world, organization).tenantId, eventType };
}
