import { sql } from "drizzle-orm";
import type { TenantTransaction } from "../database/interfaces/TenantTransaction.ts";
import { mcpGatewaySchema } from "../database/mcpGatewaySchema.ts";
import { pseudonymTablePrefix } from "./pseudonymTablePrefix.ts";

/** The mapping table of `@funduslabs/pseudonymization` in `mcp_gateway`. */
const MAPPING_TABLE = sql.raw(`"${mcpGatewaySchema.schemaName}"."${pseudonymTablePrefix}_mapping"`);

/**
 * Whether the pseudonym's mapping row exists, locking it `FOR SHARE` until
 * the transaction ends (ADR 0027 §3): an erasure, which deletes the row,
 * waits for this transaction, and one that ran first leaves no row, so the
 * caller answers `subject_erased`. The erasure itself locks it `FOR UPDATE`
 * (`mode: "update"`, ADR 0032 §2), so both orders agree. The package offers
 * its subject lock only by user id, which the gateway does not know for a
 * pseudonym.
 */
export async function lockPseudonymMapping(
  transaction: TenantTransaction,
  pseudonym: string,
  mode: "share" | "update" = "share",
): Promise<boolean> {
  const rows = await transaction.database.execute(sql`
    select 1 from ${MAPPING_TABLE}
    where tenant_id = ${transaction.tenantId} and pseudonym = ${pseudonym}
    for ${sql.raw(mode === "update" ? "update" : "share")}`);
  return rows.length > 0;
}
