import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { OPEN_REIDENTIFICATION_STATUSES } from "../constants/OPEN_REIDENTIFICATION_STATUSES.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/** The ids of the open (requested or approved) re-identifications of a pseudonym in the transaction's tenant. */
export async function findOpenReidentificationIds(
  transaction: ITenantTransaction,
  pseudonym: string,
): Promise<string[]> {
  const rows = await transaction.database
    .select({ id: reidentificationsRequest.id })
    .from(reidentificationsRequest)
    .where(
      and(
        eq(reidentificationsRequest.tenantId, transaction.tenantId),
        eq(reidentificationsRequest.pseudonym, pseudonym),
        inArray(reidentificationsRequest.status, [...OPEN_REIDENTIFICATION_STATUSES]),
      ),
    )
    .orderBy(reidentificationsRequest.id);
  return rows.map((row) => row.id);
}
