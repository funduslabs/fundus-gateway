import { sql } from "drizzle-orm";
import type { IGatewayTransaction } from "../../../interfaces/IGatewayTransaction.ts";
import type { IDefinitionCheckClaim } from "../interfaces/IDefinitionCheckClaim.ts";

/**
 * Claims up to `limit` due definition checks of every tenant for this
 * replica, in a transaction of the definition checker
 * (`withDefinitionCheckerTransactionThrowing`): their lease is set, so no other
 * replica takes them until it ends, and a fresh lease token replaces any
 * earlier claim's; rows another replica is claiming are skipped, and so
 * are paused ones (see `serversDefinitionCheck.paused`). Returns
 * their tenant, server and token, oldest due first.
 *
 * @param database - The definition checker's transaction, which sees the rows of every tenant.
 * @param input - The most checks to claim and the lease's length in milliseconds.
 * @returns The claims, each with its tenant ID, server ID and lease token; empty when none is due.
 */
export async function claimDueDefinitionChecks(
  database: IGatewayTransaction,
  input: { readonly limit: number; readonly leaseMs: number },
): Promise<IDefinitionCheckClaim[]> {
  const rows = await database.execute<{ tenant_id: string; server_id: string; lease_token: string }>(sql`
    update mcp_gateway.servers_definition_check
    set leased_until = now() + ${input.leaseMs} * interval '1 millisecond',
      lease_token = gen_random_uuid()::text
    where (tenant_id, server_id) in (
      select tenant_id, server_id from mcp_gateway.servers_definition_check
      where due_at <= now() and not paused and (leased_until is null or leased_until < now())
      order by due_at
      limit ${input.limit}
      for update skip locked
    )
    returning tenant_id, server_id, lease_token`);
  return [...rows].map((row) => ({
    tenantId: row.tenant_id,
    serverId: row.server_id,
    leaseToken: row.lease_token,
  }));
}
