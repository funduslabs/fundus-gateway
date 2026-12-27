import type { IFakeDeletionEventType, IDeletionEventOfArgs } from "@fundusstack/testing-sdk/fakes";
import type { GatewayWorld } from "./GatewayWorld.ts";
import type { PlatformDeletion } from "./platform/platformDeletion.ts";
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

/** The final deletion a step names, as the real platform's operator starts it. */
export function platformDeletionOf(what: string): PlatformDeletion {
  if (what === "the tenant") return "tenant";
  if (what === "the gateway's data") return "product";
  throw new Error(`Unknown deletion "${what}".`);
}
