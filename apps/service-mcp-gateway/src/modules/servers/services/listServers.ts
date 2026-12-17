import { permissions } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  parseFilters,
  readListPage,
} from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { serverSortValueOf } from "../mappers/serverSortValueOf.ts";
import { listServerRows } from "../repositories/listServerRows.ts";
import type { listServersQuerySchema } from "../schemas/listServersQuerySchema.ts";
import { serverStatuses } from "../serverConstants.ts";
import { canReadServers } from "./canReadServers.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * Fails with `400` `invalid_request` for the first value of a filter that the
 * operation does not declare.
 */

/**
 * `listServers`: a page of the tenant's servers, filtered by status, owner
 * and a search in name, description and prefix; by default oldest first.
 * Without a console permission it is `403` (.docs/api.md rule 4).
 */
export async function listServers(
  context: RequestContext,
  query: z.output<typeof listServersQuerySchema>,
): Promise<OperationResult> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  orHttpError(rejectUndeclared("filter[status]", statuses, serverStatuses));
  const search = query["filter[search]"]?.trim();
  if (!(await canReadServers(context))) {
    throw fundusErrorOf(
      permissionMissingError([
        permissions.manageServers,
        permissions.approveServers,
        permissions.useKillSwitch,
      ]),
    );
  }
  const page = await withTenantTransactionThrowing(context, async (transaction) =>
    orHttpError(
      await readListPage({
        query,
        sortable: ["createdAt", "name"],
        defaultSort: [{ field: "createdAt", direction: "ascending" }],
        timestampFields: ["createdAt"],
        readRows: async (request) =>
          listServerRows(transaction, {
            ...request,
            statuses,
            ownerIds: filters["owner"] ?? [],
            search: search === "" ? undefined : search,
          }),
        valueOf: serverSortValueOf,
      }),
    ),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(serverResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
