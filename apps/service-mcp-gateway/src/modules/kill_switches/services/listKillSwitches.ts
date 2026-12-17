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
import { killSwitchScopes, killSwitchStatuses } from "../killSwitchConstants.ts";
import { killSwitchResourceOf } from "../mappers/killSwitchResourceOf.ts";
import { killSwitchSortValueOf } from "../mappers/killSwitchSortValueOf.ts";
import { listKillSwitchRows } from "../repositories/listKillSwitchRows.ts";
import type { listKillSwitchesQuerySchema } from "../schemas/listKillSwitchesQuerySchema.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * Fails with `400` `invalid_request` for the first value of a filter that the
 * operation does not declare.
 */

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
): Promise<OperationResult> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  orHttpError(rejectUndeclared("filter[status]", statuses, killSwitchStatuses));
  const scopes = filters["scope"] ?? [];
  orHttpError(rejectUndeclared("filter[scope]", scopes, killSwitchScopes));
  if (!(await canReadKillSwitches(context)))
    throw fundusErrorOf(permissionMissingError([permissions.useKillSwitch]));
  const page = await withTenantTransactionThrowing(context, async (transaction) =>
    orHttpError(
      await readListPage({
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
    ),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(killSwitchResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
