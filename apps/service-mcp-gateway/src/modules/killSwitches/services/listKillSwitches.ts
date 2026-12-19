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
import { killSwitchScopes, killSwitchStatuses } from "../killSwitchConstants.ts";
import { killSwitchResourceOf } from "../mappers/killSwitchResourceOf.ts";
import { killSwitchSortValueOf } from "../mappers/killSwitchSortValueOf.ts";
import { listKillSwitchRows } from "../repositories/listKillSwitchRows.ts";
import type { listKillSwitchesQuerySchema } from "../schemas/listKillSwitchesQuerySchema.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";

/**
 * `listKillSwitches`: a page of the tenant's kill switches, active and
 * past, with who triggered and released them, when and why; filtered by
 * status, scope, server (with its tools), tool and person; by default
 * newest first. Without `mcp-gateway.use_kill_switch` it is `403`
 * (.docs/api.md rule 4).
 */
export async function listKillSwitches(
  context: RequestContext,
  query: z.output<typeof listKillSwitchesQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const statusesDeclared = rejectUndeclared("filter[status]", statuses, killSwitchStatuses);
  if (!statusesDeclared.isOk) return statusesDeclared;
  const scopes = filters["scope"] ?? [];
  const scopesDeclared = rejectUndeclared("filter[scope]", scopes, killSwitchScopes);
  if (!scopesDeclared.isOk) return scopesDeclared;
  const readable = await canReadKillSwitches(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.useKillSwitch]));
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
