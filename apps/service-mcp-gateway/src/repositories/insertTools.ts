import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { INewTool } from "../interfaces/INewTool.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Tools per insert statement, well below PostgreSQL's limit of bind parameters. */
const BATCH_SIZE = 500;

/**
 * Inserts discovered tools of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to write in.
 * @param tools - The tools to insert, written in statements of at most 500 each.
 */
export async function insertTools(
  transaction: ITenantTransaction,
  tools: readonly INewTool[],
): Promise<void> {
  for (let start = 0; start < tools.length; start += BATCH_SIZE) {
    await transaction.database.insert(serversTool).values(
      tools.slice(start, start + BATCH_SIZE).map((tool) => ({
        ...tool,
        definition: { ...tool.definition },
        tenantId: transaction.tenantId,
      })),
    );
  }
}
