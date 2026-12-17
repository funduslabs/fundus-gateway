import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  parseFilters,
  readListPage,
  type RequestError,
} from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { serverSortValueOf } from "../mappers/serverSortValueOf.ts";
import { listServerRows } from "../repositories/listServerRows.ts";
import type { listServersQuerySchema } from "../schemas/listServersQuerySchema.ts";
import { serverStatuses } from "../serverConstants.ts";
import { canReadServers } from "./canReadServers.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";

/**
 * `listServers`: a page of the tenant's servers, filtered by status, owner
 * and a search in name, description and prefix; by default oldest first.
 * Without a console permission it is `403` (.docs/api.md rule 4).
 */
export async function listServers(
  context: RequestContext,
  query: z.output<typeof listServersQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const declared = rejectUndeclared("filter[status]", statuses, serverStatuses);
  if (!declared.isOk) return declared;
  const search = query["filter[search]"]?.trim();
  const readable = await canReadServers(context);
  if (!readable.isOk) return readable;
  if (!readable.value) {
    return err(
      permissionMissingError([
        permissions.manageServers,
        permissions.approveServers,
        permissions.useKillSwitch,
      ]),
    );
  }
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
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
  );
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
