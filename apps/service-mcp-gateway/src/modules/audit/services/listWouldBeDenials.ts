import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  parseFilters,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../services/readInMemoryListPage.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { wouldBeDenialsResourceOf } from "./wouldBeDenialsResourceOf.ts";
import { countWouldBeDenials } from "../repositories/countWouldBeDenials.ts";
import type { IWouldBeDenialGroup } from "../interfaces/IWouldBeDenialGroup.ts";
import type { listWouldBeDenialsQuerySchema } from "../schemas/listWouldBeDenialsQuerySchema.ts";
import { defaultWouldBeDenialRangeMs } from "../constants/defaultWouldBeDenialRangeMs.ts";
import { MAX_WOULD_BE_DENIAL_GROUPS } from "../constants/MAX_WOULD_BE_DENIAL_GROUPS.ts";
import { MAX_WOULD_BE_DENIAL_RANGE_DAYS } from "../constants/MAX_WOULD_BE_DENIAL_RANGE_DAYS.ts";
import { auditTimeRangeOf } from "../../../services/auditTimeRangeOf.ts";

/**
 * Pages the at most 1000 groups with the most calls in that order.
 *
 * @param query - The validated query, with the cursor and the page size.
 * @param groups - The groups, most calls first, one more than the most if there are more.
 * @returns The page of resources, or the error of an invalid query.
 */
async function pageOf(
  query: z.output<typeof listWouldBeDenialsQuerySchema>,
  groups: readonly IWouldBeDenialGroup[],
) {
  return readInMemoryListPage({
    query,
    rows: groups
      .slice(0, MAX_WOULD_BE_DENIAL_GROUPS)
      .map((group, position) => ({ resource: wouldBeDenialsResourceOf(group), position })),
    defaultSort: [{ field: "position", direction: "ascending" }],
    valueOf: (row, field) => (field === "position" ? String(row.position).padStart(6, "0") : row.resource.id),
  });
}

/**
 * Counts the would-be denials of the range in a tenant transaction, one group more than the most to tell whether there are more.
 *
 * @param context - The request's context.
 * @param query - The validated query, with the grouping and the server filter.
 * @param range - The time range.
 * @returns The groups and the totals, or the request error of the transaction.
 */
async function readCounts(
  context: IRequestContext,
  query: z.output<typeof listWouldBeDenialsQuerySchema>,
  range: { readonly from: Date; readonly to: Date },
) {
  return withTenantTransaction(context, async (transaction) =>
    ok(
      await countWouldBeDenials(transaction, {
        from: range.from,
        to: range.to,
        serverIds: parseFilters(query)["server"] ?? [],
        groupBy: query.groupBy,
        limit: MAX_WOULD_BE_DENIAL_GROUPS + 1,
      }),
    ),
  );
}

/**
 * `listWouldBeDenials`: what enforcement would have blocked in a time range, the tool calls observe mode admitted without `tool#call`,
 * counted by tool or by server with the distinct callers, and the totals.
 * Read from the audit records, so it needs `mcp-gateway.read_audit`
 * (`403` without). Callers are counted by pseudonym, never
 * named, and never grouped by team, which would tie pseudonyms to people.
 * The at most 1000 groups with the most calls are paged in that order;
 * `meta` counts over the whole range.
 *
 * @param context - The request's context.
 * @param query - The validated query: time range, grouping, server filter, cursor and page size.
 * @returns The `200` answer with the page of groups and the range's totals in `meta`, or a request error.
 */
export async function listWouldBeDenials(
  context: IRequestContext,
  query: z.output<typeof listWouldBeDenialsQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const range = auditTimeRangeOf(query, {
    defaultMs: defaultWouldBeDenialRangeMs,
    maxDays: MAX_WOULD_BE_DENIAL_RANGE_DAYS,
  });
  if (!range.isOk) return range;
  const { from, to } = range.value;
  const permitted = await requireTenantPermission(context, PERMISSIONS.readAudit);
  if (!permitted.isOk) return permitted;
  const { groupBy } = query;
  const read = await readCounts(context, query, range.value);
  if (!read.isOk) return read;
  const counted = read.value;
  const page = await pageOf(query, counted.groups);
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: {
      ...createCollectionDocument({
        resources: rows.map((row) => row.resource),
        url: publicUrlOf(context.url),
        ...(nextCursor === undefined ? {} : { nextCursor }),
        ...(previousCursor === undefined ? {} : { previousCursor }),
      }),
      meta: {
        from: from.toISOString(),
        to: to.toISOString(),
        groupBy,
        ...counted.totals,
        hasMoreGroups: counted.groups.length > MAX_WOULD_BE_DENIAL_GROUPS,
      },
    },
  });
}
