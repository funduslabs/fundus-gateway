import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { openReidentificationStatuses } from "../reidentificationConstants.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/** The ids of the open (requested or approved) re-identifications of a pseudonym in the transaction's tenant. */
export async function findOpenReidentificationIds(
  transaction: TenantTransaction,
  pseudonym: string,
): Promise<string[]> {
  const rows = await transaction.database
    .select({ id: reidentificationsRequest.id })
    .from(reidentificationsRequest)
    .where(
      and(
        eq(reidentificationsRequest.tenantId, transaction.tenantId),
        eq(reidentificationsRequest.pseudonym, pseudonym),
        inArray(reidentificationsRequest.status, [...openReidentificationStatuses]),
      ),
    )
    .orderBy(reidentificationsRequest.id);
  return rows.map((row) => row.id);
}
