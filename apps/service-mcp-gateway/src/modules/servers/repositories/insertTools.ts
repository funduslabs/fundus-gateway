import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { NewTool } from "../interfaces/NewTool.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Tools per insert statement, well below PostgreSQL's limit of bind parameters. */
const BATCH_SIZE = 500;

/** Inserts discovered tools of the transaction's tenant. */
export async function insertTools(transaction: TenantTransaction, tools: readonly NewTool[]): Promise<void> {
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
