import { FundusError } from "@funduslabs/core";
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
  maxWouldBeDenialRangeMs,
} from "../wouldBeDenialConstants.ts";

/** `400` `invalid_request` for a time range the operation does not count over. */
function invalidRange(message: string): FundusError {
  return new FundusError("invalid_request", message, {
    status: 400,
    details: { source: { parameter: "filter[from]" } },
  });
}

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
  const to = query["filter[to]"] === undefined ? new Date() : new Date(query["filter[to]"]);
  const from =
    query["filter[from]"] === undefined
      ? new Date(to.getTime() - defaultWouldBeDenialRangeMs)
      : new Date(query["filter[from]"]);
  // An offset can carry a valid timestamp past the years PostgreSQL stores.
  for (const bound of [from, to]) {
    const year = bound.getUTCFullYear();
    if (Number.isNaN(year) || year < 1 || year > 9999) {
      throw invalidRange("The time range must lie between the years 1 and 9999.");
    }
  }
  if (from.getTime() >= to.getTime()) throw invalidRange("filter[from] must be before filter[to].");
  if (to.getTime() - from.getTime() > maxWouldBeDenialRangeMs) {
    throw invalidRange("The time range must not be longer than 92 days.");
  }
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
