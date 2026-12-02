import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { canReadServers } from "./canReadServers.ts";

/**
 * `getServer`: one server of the tenant with its strong `ETag`. Missing, of
 * another tenant or without a console permission it is `404`.
 */
export async function getServer(context: RequestContext, serverId: string): Promise<OperationResult> {
  if (!(await canReadServers(context))) throw notFoundError("The server");
  const row = await withTenantTransaction(context, (transaction) => findServer(transaction, { serverId }));
  if (row === undefined) throw notFoundError("The server");
  return createResourceResult({ status: 200, resource: serverResourceOf(row) });
}
