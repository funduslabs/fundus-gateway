import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IAuditTimeRange } from "../../../interfaces/IAuditTimeRange.ts";
import type { IUsageCounts } from "../../../interfaces/IUsageCounts.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";
import type { IUsageRow } from "../interfaces/IUsageRow.ts";

/** `grouping(server_id, virtual_server_id)` of each grouping set: a bit is set for each column left out. */
const ALL = 3;
const BY_SERVER = 1;
const BY_VIRTUAL_SERVER = 2;

/**
 * The calls, people, denied and observed of a group row, zero without one.
 *
 * @param row - A group row, if any.
 * @returns Its counts as numbers.
 */
function countOf(row: IUsageRow | undefined): {
  readonly calls: number;
  readonly people: number;
  readonly denied: number;
  readonly observed: number;
} {
  return {
    calls: Number(row?.calls ?? 0),
    people: Number(row?.people ?? 0),
    denied: Number(row?.denied ?? 0),
    observed: Number(row?.observed ?? 0),
  };
}

/**
 * Reads the rows of the totals and of the busiest servers and virtual
 * servers in one statement (`grouping sets`), on the index
 * `audit_record_started_at`, counted per server, virtual server and caller first.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The time range `[from, to)` and the most groups per server and per virtual server.
 * @returns The rows by grouping set, then by rank.
 */
async function selectUsageRows(
  transaction: ITenantTransaction,
  input: IAuditTimeRange & { readonly limit: number },
): Promise<readonly IUsageRow[]> {
  // The calls per server, virtual server and caller first, by hash; the grouping sets then sort far fewer rows.
  const calls = sql`select ${auditRecord.serverId} as server_id, ${auditRecord.virtualServerId} as virtual_server_id,
      ${auditRecord.principal} as principal, count(*) as calls,
      count(*) filter (where ${auditRecord.decision} = 'denied') as denied,
      count(*) filter (where ${auditRecord.decision} = 'observed') as observed
    from ${auditRecord}
    where ${auditRecord.tenantId} = ${transaction.tenantId}
      and ${auditRecord.startedAt} >= ${input.from.toISOString()}::timestamptz
      and ${auditRecord.startedAt} < ${input.to.toISOString()}::timestamptz
    group by 1, 2, 3`;
  return transaction.database.execute<IUsageRow>(sql`
    select * from (
      select grouping(server_id, virtual_server_id)::int as grouping_set, server_id, virtual_server_id,
        sum(calls) as calls, count(distinct principal) as people,
        sum(denied) as denied, sum(observed) as observed,
        count(distinct server_id) as servers, count(distinct virtual_server_id) as virtual_servers,
        -- Calls that never reached a server (an unknown tool) rank last, so they never push a server out.
        row_number() over (partition by grouping(server_id, virtual_server_id)
          order by server_id is null, sum(calls) desc, server_id, virtual_server_id) as rank
      from (${calls}) as calls
      group by grouping sets ((), (server_id), (virtual_server_id))
    ) as groups
    where rank <= ${input.limit}
    order by grouping_set, rank`);
}

/**
 * The usage counts of the group rows.
 *
 * @param rows - The rows of `selectUsageRows`.
 * @returns The totals and the counts per server and per virtual server.
 */
function usageCountsOf(rows: readonly IUsageRow[]): IUsageCounts {
  const total = rows.find((row) => row.grouping_set === ALL);
  return {
    totals: {
      ...countOf(total),
      servers: Number(total?.servers ?? 0),
      virtualServers: Number(total?.virtual_servers ?? 0),
    },
    byServer: rows.flatMap((row) =>
      row.grouping_set === BY_SERVER && row.server_id !== null
        ? [{ serverId: row.server_id, ...countOf(row) }]
        : [],
    ),
    byVirtualServer: rows.flatMap((row) =>
      row.grouping_set === BY_VIRTUAL_SERVER && row.virtual_server_id !== null
        ? [{ virtualServerId: row.virtual_server_id, ...countOf(row) }]
        : [],
    ),
  };
}

/**
 * Counts the calls of the transaction's tenant in `[from, to)`, whatever their decision, on the index `audit_record_started_at`,
 * counted per server, virtual server and caller first:
 * the totals, and per server and per virtual server, each most calls
 * first and at most `limit` groups, with how many were denied and how many
 * observe mode let through. One statement (`grouping sets`), so all counts
 * are of the same records. Never by client; callers are
 * counted by pseudonym or service account id.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The time range `[from, to)` and the most groups per server and per virtual server.
 * @returns The totals and the counts per server and per virtual server, with calls, people, denied and observed.
 */
export async function countUsage(
  transaction: ITenantTransaction,
  input: IAuditTimeRange & { readonly limit: number },
): Promise<IUsageCounts> {
  return usageCountsOf(await selectUsageRows(transaction, input));
}
