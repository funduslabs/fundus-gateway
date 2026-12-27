import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import {
  createCollectionDocument,
  type IListPage,
  type IListRowsRequest,
  type IOperationResult,
  parseFilters,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { IServerListFilters } from "../interfaces/IServerListFilters.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { serverSortValueOf } from "./serverSortValueOf.ts";
import { listServerRows } from "../repositories/listServerRows.ts";
import type { listServersQuerySchema } from "../schemas/listServersQuerySchema.ts";
import { SERVER_STATUSES } from "../constants/SERVER_STATUSES.ts";
import { canReadServers } from "./canReadServers.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { rejectUndeclared } from "../../../services/rejectUndeclared.ts";

/**
 * `listServers`: a page of the tenant's servers, filtered by status, owner
 * and a search in name, description and prefix; by default oldest first.
 * Without a console permission it is `403` (.docs/api.md rule 4).
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @param query - The parsed query with the status, owner and search filters, sort, page size and cursor.
 * @returns The `200` result with a page of server resources, or the `400`, `403`, cursor or read error.
 */
export async function listServers(
  context: IRequestContext,
  query: z.output<typeof listServersQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const declared = rejectUndeclared("filter[status]", statuses, SERVER_STATUSES);
  if (!declared.isOk) return declared;
  const search = query["filter[search]"]?.trim();
  const readable = await checkReadable(context);
  if (!readable.isOk) return readable;
  const page = await readServerPage(context, query, {
    statuses,
    ownerIds: filters["owner"] ?? [],
    search: search === "" ? undefined : search,
  });
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(serverResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}

/**
 * Reads a page of the tenant's servers, in a transaction of its own.
 *
 * @param context - The request, with the caller's tenant.
 * @param query - The parsed query with the sort, page size and cursor.
 * @param filters - The statuses and owners to keep, and the search in name, description and prefix.
 * @returns The page's rows and cursors, or the cursor or read error.
 */
function readServerPage(
  context: IRequestContext,
  query: z.output<typeof listServersQuerySchema>,
  filters: Omit<IServerListFilters, keyof IListRowsRequest>,
): Promise<IResult<IListPage<IServerRow>, IRequestError>> {
  return withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["createdAt", "name"],
      defaultSort: [{ field: "createdAt", direction: "ascending" }],
      timestampFields: ["createdAt"],
      readRows: async (request) => listServerRows(transaction, { ...request, ...filters }),
      valueOf: serverSortValueOf,
    }),
  );
}

/**
 * Checks that the caller holds a console permission that reads servers.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @returns Nothing, or the `403` or the error of the check.
 */
async function checkReadable(context: IRequestContext): Promise<IResult<void, IRequestError>> {
  const readable = await canReadServers(context);
  if (!readable.isOk) return readable;
  if (readable.value) return ok(undefined);
  return err(
    permissionMissingError([
      PERMISSIONS.manageServers,
      PERMISSIONS.approveServers,
      PERMISSIONS.useKillSwitch,
    ]),
  );
}
