import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IAuditTimeRange } from "../../../interfaces/IAuditTimeRange.ts";
import type { IDenialCounts } from "../../../interfaces/IDenialCounts.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";
import type { IDenialRow } from "../interfaces/IDenialRow.ts";

/** `grouping(reason, server_id, tool_id)` of each grouping set: a bit is set for each column left out. */
const ALL = 7;
const BY_REASON = 3;
const BY_SERVER = 5;
const BY_TOOL = 4;

/**
 * Counts the denied calls of the transaction's tenant in `[from, to)`
 * on the partial index `audit_record_denials`: the totals,
 * and per reason, per server and per tool (a tool call's item), each most
 * calls first and per server and tool at most `limit` groups. One statement
 * (`grouping sets`), so all counts are of the same records; callers are
 * counted by pseudonym or service account id, never resolved to a person.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The time range `[from, to)` and the most groups per server and per tool.
 * @returns The totals and the counts per reason, per server and per tool, each with calls and people.
 */
export async function countDenials(
  transaction: ITenantTransaction,
  input: IAuditTimeRange & { readonly limit: number },
): Promise<IDenialCounts> {
  const tool = sql`case when ${auditRecord.itemType} = 'tool' then ${auditRecord.itemId} end`;
  const grouping = sql`grouping(${auditRecord.reason}, ${auditRecord.serverId}, ${tool})`;
  const rows = await transaction.database.execute<IDenialRow>(sql`
    select * from (
      select ${grouping}::int as grouping_set, ${auditRecord.reason} as reason,
        ${auditRecord.serverId} as server_id, ${tool} as tool_id,
        count(*) as calls, count(distinct ${auditRecord.principal}) as people,
        count(distinct ${tool}) as tools, count(distinct ${auditRecord.serverId}) as servers,
        -- Groups without a server or tool rank last, so they never push a real one out of the limit.
        row_number() over (partition by ${grouping}
          order by ${auditRecord.serverId} is null, ${tool} is null, count(*) desc,
            ${auditRecord.reason}, ${auditRecord.serverId}, ${tool}) as rank
      from ${auditRecord}
      where ${auditRecord.tenantId} = ${transaction.tenantId}
        and ${auditRecord.decision} = 'denied'
        and ${auditRecord.startedAt} >= ${input.from.toISOString()}::timestamptz and ${auditRecord.startedAt} < ${input.to.toISOString()}::timestamptz
      group by grouping sets ((), (${auditRecord.reason}), (${auditRecord.serverId}), (${auditRecord.serverId}, ${tool}))
    ) as groups
    where grouping_set = ${BY_REASON} or rank <= ${input.limit}
    order by grouping_set, rank`);
  const total = rows.find((row) => row.grouping_set === ALL);
  const countOf = (row: IDenialRow) => ({ calls: Number(row.calls), people: Number(row.people) });
  return {
    totals: {
      calls: Number(total?.calls ?? 0),
      people: Number(total?.people ?? 0),
      tools: Number(total?.tools ?? 0),
      servers: Number(total?.servers ?? 0),
    },
    byReason: rows.flatMap((row) =>
      row.grouping_set === BY_REASON && row.reason !== null ? [{ reason: row.reason, ...countOf(row) }] : [],
    ),
    byServer: rows.flatMap((row) =>
      row.grouping_set === BY_SERVER && row.server_id !== null
        ? [{ serverId: row.server_id, ...countOf(row) }]
        : [],
    ),
    byTool: rows.flatMap((row) =>
      row.grouping_set === BY_TOOL && row.server_id !== null && row.tool_id !== null
        ? [{ serverId: row.server_id, toolId: row.tool_id, ...countOf(row) }]
        : [],
    ),
  };
}
