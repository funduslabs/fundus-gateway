import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversServer } from "../tables/serversServer.ts";

/**
 * Stores the ZedToken of the server object's last relationship write with
 * the server; `false` when the server no longer exists. `updated_at` stays,
 * since the token is no attribute of the resource.
 */
export async function updateServerZedToken(
  transaction: TenantTransaction,
  input: { readonly id: string; readonly zedToken: string },
): Promise<boolean> {
  const updated = await transaction.database
    .update(serversServer)
    .set({ zedToken: input.zedToken })
    .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, input.id)))
    .returning({ id: serversServer.id });
  return updated.length === 1;
}
