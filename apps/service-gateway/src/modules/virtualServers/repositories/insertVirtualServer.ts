import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { INewVirtualServer } from "../interfaces/INewVirtualServer.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/**
 * Inserts a virtual server of the transaction's tenant. Fails with
 * PostgreSQL's `unique_violation` on `virtual_servers_server_slug` when the
 * tenant has a virtual server with that slug, which rolls back the whole
 * transaction.
 *
 * @param transaction - The tenant transaction to write in.
 * @param virtualServer - The virtual server to insert, without its tenant.
 * @returns The inserted row, or `500` `internal` if the statement returned none.
 */
export async function insertVirtualServer(
  transaction: ITenantTransaction,
  virtualServer: INewVirtualServer,
): Promise<IResult<IVirtualServerRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .insert(virtualServersServer)
      .values({ ...virtualServer, tenantId: transaction.tenantId })
      .returning(),
    "The virtual server was not inserted.",
  );
}
