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
import { permissionResourceOf } from "../mappers/permissionResourceOf.ts";
import { permissionSortValueOf } from "../mappers/permissionSortValueOf.ts";
import { accesses } from "../permissionConstants.ts";
import { listGrantRows } from "../repositories/listGrantRows.ts";
import type { listPermissionsQuerySchema } from "../schemas/listPermissionsQuerySchema.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * Fails with `400` `invalid_request` for the first value of a filter that the
 * operation does not declare.
 */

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
): Promise<OperationResult> {
  const filters = parseFilters(query);
  const accessFilter = filters["access"] ?? [];
  orHttpError(rejectUndeclared("filter[access]", accessFilter, accesses));
  if (!(await canReadPermissions(context)))
    throw fundusErrorOf(permissionMissingError([permissions.manageServers]));
  const page = await withTenantTransactionThrowing(context, async (transaction) =>
    orHttpError(
      await readListPage({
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
    ),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(permissionResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
