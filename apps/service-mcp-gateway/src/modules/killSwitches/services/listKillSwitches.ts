import { err, type IResult, ok } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  parseFilters,
  readListPage,
  type RequestError,
} from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { KILL_SWITCH_SCOPES } from "../../../constants/KILL_SWITCH_SCOPES.ts";
import { KILL_SWITCH_STATUSES } from "../../../constants/KILL_SWITCH_STATUSES.ts";
import { killSwitchResourceOf } from "./killSwitchResourceOf.ts";
import { killSwitchSortValueOf } from "./killSwitchSortValueOf.ts";
import { listKillSwitchRows } from "../repositories/listKillSwitchRows.ts";
import type { listKillSwitchesQuerySchema } from "../schemas/listKillSwitchesQuerySchema.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { rejectUndeclared } from "../../../services/rejectUndeclared.ts";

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
): Promise<IResult<OperationResult, RequestError>> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const statusesDeclared = rejectUndeclared("filter[status]", statuses, KILL_SWITCH_STATUSES);
  if (!statusesDeclared.isOk) return statusesDeclared;
  const scopes = filters["scope"] ?? [];
  const scopesDeclared = rejectUndeclared("filter[scope]", scopes, KILL_SWITCH_SCOPES);
  if (!scopesDeclared.isOk) return scopesDeclared;
  const readable = await canReadKillSwitches(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.useKillSwitch]));
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["triggeredAt"],
      defaultSort: [{ field: "triggeredAt", direction: "descending" }],
      timestampFields: ["triggeredAt"],
      readRows: async (request) =>
        listKillSwitchRows(transaction, {
          ...request,
          statuses,
          scopes,
          serverIds: filters["server"] ?? [],
          toolIds: filters["tool"] ?? [],
          personIds: filters["person"] ?? [],
        }),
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
