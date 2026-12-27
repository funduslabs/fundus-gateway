import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { findToolReferences } from "../repositories/findToolReferences.ts";
import type { IVirtualServerResource } from "../interfaces/IVirtualServerResource.ts";
import type { IVirtualServerRow } from "../interfaces/IVirtualServerRow.ts";
import { virtualServerResourceOf } from "./virtualServerResourceOf.ts";
import { findVirtualServerTools } from "../repositories/findVirtualServerTools.ts";

/**
 * The resources of virtual servers with their selected tools. A selected
 * tool is available while it is still stored with the same server and that
 * server is `approved`; a tool of a blocked, rejected or removed server, or
 * one its server no longer lists, stays selected but is unavailable. A change passes `shouldLock`, so the servers it read cannot
 * change status until it commits and its `ETag` check stays true.
 *
 * @param transaction - The tenant transaction to read in.
 * @param rows - The stored virtual servers.
 * @param options - Whether to lock the rows of the selected tools' servers; not by default.
 * @returns One resource per row, in the order of the rows.
 */
export async function virtualServerResourcesOf(
  transaction: ITenantTransaction,
  rows: readonly IVirtualServerRow[],
  options: { readonly shouldLock?: boolean } = {},
): Promise<IVirtualServerResource[]> {
  const tools = await findVirtualServerTools(
    transaction,
    rows.map((row) => row.id),
  );
  const references = await findToolReferences(transaction, {
    toolIds: [...new Set(tools.map((tool) => tool.toolId))],
    ...(options.shouldLock === true ? { shouldLock: true } : {}),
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
