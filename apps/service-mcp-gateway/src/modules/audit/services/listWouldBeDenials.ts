import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { type OperationResult, parseFilters } from "@funduslabs/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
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
 * `listWouldBeDenials`: what enforcement would have blocked in a time range
 * (ADR 0026 §3), the tool calls observe mode admitted without `tool#call`,
 * counted by tool or by server with the distinct callers, and the totals.
 * Read from the audit records, so it needs `mcp_gateway.read_audit`
 * (`403` without; ADR 0003 §4). Callers are counted by pseudonym, never
 * named, and never grouped by team, which would tie pseudonyms to people.
 */
export async function listWouldBeDenials(
  context: RequestContext,
  query: z.output<typeof listWouldBeDenialsQuerySchema>,
): Promise<OperationResult> {
  const { from, to } = auditTimeRangeOf(query, {
    defaultMs: defaultWouldBeDenialRangeMs,
    maxDays: maxWouldBeDenialRangeDays,
  });
  await requireTenantPermission(context, permissions.readAudit);
  const { groupBy } = query;
  const counted = await withTenantTransaction(context, (transaction) =>
    countWouldBeDenials(transaction, {
      from,
      to,
      serverIds: parseFilters(query)["server"] ?? [],
      groupBy,
      limit: maxWouldBeDenialGroups + 1,
    }),
  );
  return {
    status: 200,
    document: {
      data: counted.groups.slice(0, maxWouldBeDenialGroups).map(wouldBeDenialsResourceOf),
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
