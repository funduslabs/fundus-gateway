import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { toursTour } from "../tables/toursTour.ts";

/**
 * Deletes how far a person got in the guided tour, when the person is erased.
 *
 * @param transaction - The transaction of the erasure.
 * @param userId - The platform's id of the person.
 */
export async function deleteTour(transaction: ITenantTransaction, userId: string): Promise<void> {
  await transaction.database
    .delete(toursTour)
    .where(and(eq(toursTour.tenantId, transaction.tenantId), eq(toursTour.userId, userId)));
}
