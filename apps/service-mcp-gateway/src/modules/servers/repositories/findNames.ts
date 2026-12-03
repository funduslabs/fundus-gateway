import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversServer } from "../tables/serversServer.ts";
import { serversTool } from "../tables/serversTool.ts";

/** The current names of the transaction's tenant's servers with the given ids, by id; a removed one is missing. */
export async function findServerNames(
  transaction: TenantTransaction,
  serverIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (serverIds.length === 0) return new Map();
  const rows = await transaction.database
    .select({ id: serversServer.id, name: serversServer.name })
    .from(serversServer)
    .where(and(eq(serversServer.tenantId, transaction.tenantId), inArray(serversServer.id, [...serverIds])));
  return new Map(rows.map((row) => [row.id, row.name]));
}

/** The current names at their server of the transaction's tenant's tools with the given ids, by id. */
export async function findToolNames(
  transaction: TenantTransaction,
  toolIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (toolIds.length === 0) return new Map();
  const rows = await transaction.database
    .select({ id: serversTool.id, name: serversTool.name })
    .from(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), inArray(serversTool.id, [...toolIds])));
  return new Map(rows.map((row) => [row.id, row.name]));
}
