import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { ISelectedTool } from "../interfaces/ISelectedTool.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";

/**
 * Selects tools for a virtual server of the transaction's tenant. Fails
 * with PostgreSQL's `unique_violation` on `virtual_servers_tool_exposed_name`
 * when one of their exposed names is already selected there.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The virtual server's ID and the tools to select, each with its exposed name; none inserts nothing.
 */
export async function insertVirtualServerTools(
  transaction: ITenantTransaction,
  input: { readonly virtualServerId: string; readonly tools: readonly ISelectedTool[] },
): Promise<void> {
  if (input.tools.length === 0) return;
  await transaction.database.insert(virtualServersTool).values(
    input.tools.map((tool) => ({
      ...tool,
      tenantId: transaction.tenantId,
      virtualServerId: input.virtualServerId,
    })),
  );
}
