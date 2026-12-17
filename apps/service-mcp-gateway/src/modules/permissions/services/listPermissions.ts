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
import { permissionResourceOf } from "../mappers/permissionResourceOf.ts";
import { permissionSortValueOf } from "../mappers/permissionSortValueOf.ts";
import { accesses } from "../permissionConstants.ts";
import { listGrantRows } from "../repositories/listGrantRows.ts";
import type { listPermissionsQuerySchema } from "../schemas/listPermissionsQuerySchema.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";

/**
 * `listPermissions`: a page of the tenant's grants, filtered by server
 * (with its tools), tool, subject and access; by default oldest first.
 * Without `mcp-gateway.manage_servers` it is `403` (.docs/api.md
 * rule 4). A subject filter lists direct grants; what a person may do
 * through their teams is `getToolPermissionCheck`'s answer.
 */
export async function listPermissions(
  context: RequestContext,
  query: z.output<typeof listPermissionsQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const filters = parseFilters(query);
  const accessFilter = filters["access"] ?? [];
  const declared = rejectUndeclared("filter[access]", accessFilter, accesses);
  if (!declared.isOk) return declared;
  const readable = await canReadPermissions(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.manageServers]));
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
