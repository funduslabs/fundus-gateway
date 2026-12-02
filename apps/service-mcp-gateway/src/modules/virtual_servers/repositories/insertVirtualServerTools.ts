import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { SelectedTool } from "../interfaces/SelectedTool.ts";
import { virtualServersTool } from "../tables/virtualServersTool.ts";

/**
 * Selects tools for a virtual server of the transaction's tenant. Fails
 * with PostgreSQL's `unique_violation` on `virtual_servers_tool_exposed_name`
 * when one of their exposed names is already selected there.
 */
export async function insertVirtualServerTools(
  transaction: TenantTransaction,
  input: { readonly virtualServerId: string; readonly tools: readonly SelectedTool[] },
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
