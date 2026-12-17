import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult, parseFilters } from "@fundusstack/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../shared/http/readInMemoryListPage.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { wouldBeDenialsResourceOf } from "../mappers/wouldBeDenialsResourceOf.ts";
import { countWouldBeDenials } from "../repositories/countWouldBeDenials.ts";
import type { listWouldBeDenialsQuerySchema } from "../schemas/listWouldBeDenialsQuerySchema.ts";
import {
  defaultWouldBeDenialRangeMs,
  maxWouldBeDenialGroups,
  maxWouldBeDenialRangeDays,
} from "../wouldBeDenialConstants.ts";
import { auditTimeRangeOf } from "./auditTimeRangeOf.ts";

/**
 * `listWouldBeDenials`: what enforcement would have blocked in a time range, the tool calls observe mode admitted without `tool#call`,
 * counted by tool or by server with the distinct callers, and the totals.
 * Read from the audit records, so it needs `mcp-gateway.read_audit`
 * (`403` without). Callers are counted by pseudonym, never
 * named, and never grouped by team, which would tie pseudonyms to people.
 * The at most 1000 groups with the most calls are paged in that order;
 * `meta` counts over the whole range.
 */
export async function listWouldBeDenials(
  context: RequestContext,
  query: z.output<typeof listWouldBeDenialsQuerySchema>,
): Promise<OperationResult> {
  const { from, to } = auditTimeRangeOf(query, {
    defaultMs: defaultWouldBeDenialRangeMs,
    maxDays: maxWouldBeDenialRangeDays,
  });
  valueOf(await requireTenantPermission(context, permissions.readAudit));
  const { groupBy } = query;
  const counted = await withTenantTransactionThrowing(context, (transaction) =>
    countWouldBeDenials(transaction, {
      from,
      to,
      serverIds: parseFilters(query)["server"] ?? [],
      groupBy,
      limit: maxWouldBeDenialGroups + 1,
    }),
  );
  const page = await readInMemoryListPage({
    query,
    rows: counted.groups
      .slice(0, maxWouldBeDenialGroups)
      .map((group, position) => ({ resource: wouldBeDenialsResourceOf(group), position })),
    defaultSort: [{ field: "position", direction: "ascending" }],
    valueOf: (row, field) => (field === "position" ? String(row.position).padStart(6, "0") : row.resource.id),
  });
  return {
    status: 200,
    document: {
      ...createCollectionDocument({
        resources: page.rows.map((row) => row.resource),
        url: publicUrlOf(context.url),
        ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
        ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
      }),
      meta: {
        from: from.toISOString(),
        to: to.toISOString(),
        groupBy,
        ...counted.totals,
        truncated: counted.groups.length > maxWouldBeDenialGroups,
      },
    },
  };
}
