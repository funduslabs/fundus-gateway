import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  parseFilters,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { permissionResourceOf } from "./permissionResourceOf.ts";
import { permissionSortValueOf } from "./permissionSortValueOf.ts";
import { ACCESSES } from "../constants/ACCESSES.ts";
import { listGrantRows } from "../repositories/listGrantRows.ts";
import type { listPermissionsQuerySchema } from "../schemas/listPermissionsQuerySchema.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { rejectUndeclared } from "../../../services/rejectUndeclared.ts";

/**
 * `listPermissions`: a page of the tenant's grants, filtered by server
 * (with its tools), tool, subject and access; by default oldest first.
 * Without `mcp-gateway.manage_servers` it is `403` (.docs/api.md
 * rule 4). A subject filter lists direct grants; what a person may do
 * through their teams is `getToolPermissionCheck`'s answer.
 *
 * @param context - The request's context.
 * @param query - The validated list query: filters, sort, cursor and page size.
 * @returns The `200` answer with the page and its cursors, or the `400`, `403` or other request error.
 */
export async function listPermissions(
  context: IRequestContext,
  query: z.output<typeof listPermissionsQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const filters = parseFilters(query);
  const accessFilter = filters["access"] ?? [];
  const declared = rejectUndeclared("filter[access]", accessFilter, ACCESSES);
  if (!declared.isOk) return declared;
  const readable = await canReadPermissions(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.manageServers]));
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["createdAt"],
      defaultSort: [{ field: "createdAt", direction: "ascending" }],
      timestampFields: ["createdAt"],
      readRows: async (request) =>
        listGrantRows(transaction, {
          ...request,
          serverIds: filters["server"] ?? [],
          toolIds: filters["tool"] ?? [],
          subjectIds: filters["subject"] ?? [],
          accesses: accessFilter,
        }),
      valueOf: permissionSortValueOf,
    }),
  );
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(permissionResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
