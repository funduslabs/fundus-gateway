import { isStepOfFocus } from "@fundusstack/mcp-gateway-contracts";
import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { ITourRow } from "../interfaces/ITourRow.ts";
import { toursTour } from "../tables/toursTour.ts";

/**
 * How far a person of the transaction's tenant got in the guided tour. A
 * step that a later version of the tour no longer has counts as none: the
 * person starts again.
 *
 * @param transaction - The tenant transaction to read in.
 * @param userId - The platform's id of the person.
 * @returns Where they stand, or undefined when they never started it.
 */
export async function findTour(
  transaction: ITenantTransaction,
  userId: string,
): Promise<ITourRow | undefined> {
  const [tour] = await transaction.database
    .select({ status: toursTour.status, focus: toursTour.focus, step: toursTour.step, call: toursTour.call })
    .from(toursTour)
    .where(and(eq(toursTour.tenantId, transaction.tenantId), eq(toursTour.userId, userId)));
  return tour !== undefined && isStepOfFocus(tour) ? tour : undefined;
}
