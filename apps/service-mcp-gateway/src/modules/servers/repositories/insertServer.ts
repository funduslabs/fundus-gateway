import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { INewServer } from "../interfaces/INewServer.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serversServer } from "../../../tables/serversServer.ts";

/**
 * Inserts a server of the transaction's tenant. Fails with PostgreSQL's
 * `unique_violation` on `servers_server_prefix` when the tenant has a
 * server with that prefix, which rolls back the whole transaction.
 *
 * @param transaction - The tenant transaction to insert in.
 * @param server - The server's columns, without the tenant, timestamps and ZedToken.
 * @returns The inserted row, or `500` `internal` when the insert returned none.
 */
export async function insertServer(
  transaction: ITenantTransaction,
  server: INewServer,
): Promise<IResult<IServerRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .insert(serversServer)
      .values({ ...server, tenantId: transaction.tenantId })
      .returning(),
    "The server was not inserted.",
  );
}
