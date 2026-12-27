import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { mcpGatewaySchema } from "../tables/mcpGatewaySchema.ts";
import { PSEUDONYM_TABLE_PREFIX } from "../constants/PSEUDONYM_TABLE_PREFIX.ts";

/** The mapping table of `@fundusstack/server-sdk/pseudonymization` in `mcp_gateway`. */
const MAPPING_TABLE = sql.raw(`"${mcpGatewaySchema.schemaName}"."${PSEUDONYM_TABLE_PREFIX}_mapping"`);

/**
 * Whether the pseudonym's mapping row exists, locking it `FOR SHARE` until
 * the transaction ends: an erasure, which deletes the row,
 * waits for this transaction, and one that ran first leaves no row, so the
 * caller answers `subject_erased`. The erasure itself locks it `FOR UPDATE`
 * (`mode: "update"`), so both orders agree. The package offers
 * its subject lock only by user id, which the gateway does not know for a
 * pseudonym.
 *
 * @param transaction - The tenant transaction that holds the lock.
 * @param pseudonym - The pseudonym whose mapping row is locked.
 * @param mode - `share` for a reader, `update` for the erasure; `share` by default.
 * @returns True if the mapping row exists, false once the subject is erased.
 */
export async function lockPseudonymMapping(
  transaction: ITenantTransaction,
  pseudonym: string,
  mode: "share" | "update" = "share",
): Promise<boolean> {
  const rows = await transaction.database.execute(sql`
    select 1 from ${MAPPING_TABLE}
    where tenant_id = ${transaction.tenantId} and pseudonym = ${pseudonym}
    for ${sql.raw(mode === "update" ? "update" : "share")}`);
  return rows.length > 0;
}
