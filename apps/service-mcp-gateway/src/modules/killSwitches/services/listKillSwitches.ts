import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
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
import { KILL_SWITCH_SCOPES } from "../../../constants/KILL_SWITCH_SCOPES.ts";
import { KILL_SWITCH_STATUSES } from "../../../constants/KILL_SWITCH_STATUSES.ts";
import { killSwitchResourceOf } from "./killSwitchResourceOf.ts";
import type { IKillSwitchListFilters } from "../interfaces/IKillSwitchListFilters.ts";
import { killSwitchSortValueOf } from "./killSwitchSortValueOf.ts";
import { listKillSwitchRows } from "../repositories/listKillSwitchRows.ts";
import type { listKillSwitchesQuerySchema } from "../schemas/listKillSwitchesQuerySchema.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { rejectUndeclared } from "../../../services/rejectUndeclared.ts";

/**
 * The filters of the query: `invalid_request` for an undeclared status or scope.
 *
 * @param query - The parsed query.
 * @returns The filters, each empty when not sent, or the error of the first undeclared value.
 */
function listFiltersOf(
  query: z.output<typeof listKillSwitchesQuerySchema>,
): IResult<Omit<IKillSwitchListFilters, keyof IListRowsRequest>, IRequestError> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const statusesDeclared = rejectUndeclared("filter[status]", statuses, KILL_SWITCH_STATUSES);
  if (!statusesDeclared.isOk) return statusesDeclared;
  const scopes = filters["scope"] ?? [];
  const scopesDeclared = rejectUndeclared("filter[scope]", scopes, KILL_SWITCH_SCOPES);
  if (!scopesDeclared.isOk) return scopesDeclared;
  return ok({
    statuses,
    scopes,
    serverIds: filters["server"] ?? [],
    toolIds: filters["tool"] ?? [],
    personIds: filters["person"] ?? [],
  });
}

/**
 * `listKillSwitches`: a page of the tenant's kill switches, active and
 * past, with who triggered and released them, when and why; filtered by
 * status, scope, server (with its tools), tool and person; by default
 * newest first. Without `mcp-gateway.use_kill_switch` it is `403`
 * (.docs/api.md rule 4).
 *
 * @param context - The request context of the caller.
 * @param query - The parsed query: page size, cursor, sort and the filters.
 * @returns A `200` with the page of `kill-switches` resources, or `invalid_request` for an undeclared status or scope.
 */
export async function listKillSwitches(
  context: IRequestContext,
  query: z.output<typeof listKillSwitchesQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const listFilters = listFiltersOf(query);
  if (!listFilters.isOk) return listFilters;
  const readable = await canReadKillSwitches(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.useKillSwitch]));
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["triggeredAt"],
      defaultSort: [{ field: "triggeredAt", direction: "descending" }],
      timestampFields: ["triggeredAt"],
      readRows: async (request) => listKillSwitchRows(transaction, { ...request, ...listFilters.value }),
      valueOf: killSwitchSortValueOf,
    }),
  );
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(killSwitchResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
