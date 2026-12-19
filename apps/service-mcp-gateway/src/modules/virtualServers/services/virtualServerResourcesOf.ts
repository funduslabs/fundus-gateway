import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { findToolReferences } from "../../servers/repositories/findToolReferences.ts";
import type { VirtualServerResource } from "../interfaces/VirtualServerResource.ts";
import type { VirtualServerRow } from "../interfaces/VirtualServerRow.ts";
import { virtualServerResourceOf } from "../mappers/virtualServerResourceOf.ts";
import { findVirtualServerTools } from "../repositories/findVirtualServerTools.ts";

/**
 * The resources of virtual servers with their selected tools. A selected
 * tool is available while it is still stored with the same server and that
 * server is `approved`; a tool of a blocked, rejected or removed server, or
 * one its server no longer lists, stays selected but is unavailable. A change passes `lock`, so the servers it read cannot
 * change status until it commits and its `ETag` check stays true.
 */
export async function virtualServerResourcesOf(
  transaction: TenantTransaction,
  rows: readonly VirtualServerRow[],
  options: { readonly lock?: boolean } = {},
): Promise<VirtualServerResource[]> {
  const tools = await findVirtualServerTools(
    transaction,
    rows.map((row) => row.id),
  );
  const references = await findToolReferences(transaction, {
    toolIds: [...new Set(tools.map((tool) => tool.toolId))],
    ...(options.lock === true ? { lock: true } : {}),
  });
  const serverOf = new Map(
    references
      .filter((reference) => reference.serverStatus === "approved")
      .map((reference) => [reference.toolId, reference.serverId]),
  );
  const available = new Set(
    tools.filter((tool) => serverOf.get(tool.toolId) === tool.serverId).map((tool) => tool.toolId),
  );
  return rows.map((row) =>
    virtualServerResourceOf(
      row,
      tools.filter((tool) => tool.virtualServerId === row.id),
      available,
    ),
  );
}
