import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { ITourRow } from "../interfaces/ITourRow.ts";
import { toursTour } from "../tables/toursTour.ts";

/**
 * Stores where a person of the transaction's tenant stands in the guided tour.
 *
 * @param transaction - The tenant transaction to write in.
 * @param userId - The platform's id of the person.
 * @param tour - Where they stand from now on.
 */
export async function saveTour(
  transaction: ITenantTransaction,
  userId: string,
  tour: ITourRow,
): Promise<void> {
  await transaction.database
    .insert(toursTour)
    .values({ tenantId: transaction.tenantId, userId, ...tour })
    .onConflictDoUpdate({ target: [toursTour.tenantId, toursTour.userId], set: tour });
}
