import { and, countDistinct, eq, gte, inArray, lt, max, min, sql, type SQL } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IWouldBeDenialGroup } from "../interfaces/IWouldBeDenialGroup.ts";
import type { IWouldBeDenialTotals } from "../interfaces/IWouldBeDenialTotals.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";
import type { WOULD_BE_DENIAL_GROUPINGS } from "../constants/WOULD_BE_DENIAL_GROUPINGS.ts";

/**
 * Counts the would-be denials of the transaction's tenant in `[from, to)`: the audit records of tool calls admitted in observe mode
 * without `tool#call` (`decision = 'observed'`), optionally of some servers
 * only. Returns up to `limit` groups by tool or by server, most calls
 * first, and the totals over all groups, both from one statement
 * (`grouping sets`), so they count the same records; callers are counted by
 * their pseudonym or service account id, never resolved to a person.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The time range, the server IDs to keep (none keeps all), the grouping and the most groups.
 * @returns The groups, each with the tool's latest name when grouped by tool, and the totals over all groups.
 */
export async function countWouldBeDenials(
  transaction: ITenantTransaction,
  input: {
    readonly from: Date;
    readonly to: Date;
    readonly serverIds: readonly string[];
    readonly groupBy: (typeof WOULD_BE_DENIAL_GROUPINGS)[number];
    readonly limit: number;
  },
): Promise<{ readonly groups: IWouldBeDenialGroup[]; readonly totals: IWouldBeDenialTotals }> {
  const conditions: SQL[] = [
    eq(auditRecord.tenantId, transaction.tenantId),
    eq(auditRecord.decision, "observed"),
    eq(auditRecord.itemType, "tool"),
    gte(auditRecord.startedAt, input.from),
    lt(auditRecord.startedAt, input.to),
    sql`${auditRecord.serverId} is not null`,
    sql`${auditRecord.itemId} is not null`,
  ];
  if (input.serverIds.length > 0) conditions.push(inArray(auditRecord.serverId, [...input.serverIds]));
  const isByTool = input.groupBy === "tool";
  const groupColumns = isByTool
    ? sql`${auditRecord.serverId}, ${auditRecord.itemId}`
    : sql`${auditRecord.serverId}`;
  // `count(*)` is a bigint, which postgres.js reads as a string.
  const calls = sql<number>`count(*)`.mapWith(Number);
  const rows = await transaction.database
    .select({
      // 1 on the row of the totals over all groups, 0 on a group's.
      total: sql<number>`grouping(${auditRecord.serverId})`.mapWith(Number),
      serverId: sql<string | null>`${auditRecord.serverId}`,
      toolId: isByTool ? sql<string | null>`${auditRecord.itemId}` : sql<string | null>`null`,
      calls,
      people: countDistinct(auditRecord.principal),
      tools: countDistinct(auditRecord.itemId),
      servers: countDistinct(auditRecord.serverId),
      firstCalledAt: min(auditRecord.startedAt),
      lastCalledAt: max(auditRecord.startedAt),
    })
    .from(auditRecord)
    .where(and(...conditions))
    .groupBy(sql`grouping sets ((${groupColumns}), ())`)
    .orderBy(
      sql`grouping(${auditRecord.serverId}) desc`,
      sql`count(*) desc`,
      isByTool ? sql`${auditRecord.itemId}` : sql`${auditRecord.serverId}`,
    )
    .limit(input.limit + 1);
  const [first, ...rest] = rows;
  // The latest name of each listed tool, asked for those tools only: a tool renamed at its server keeps its id.
  const toolIds = isByTool ? rest.flatMap((row) => (row.toolId === null ? [] : [row.toolId])) : [];
  const names =
    toolIds.length === 0
      ? []
      : await transaction.database
          .selectDistinctOn([auditRecord.itemId], {
            toolId: sql<string>`${auditRecord.itemId}`,
            name: auditRecord.upstreamName,
          })
          .from(auditRecord)
          .where(and(...conditions, inArray(auditRecord.itemId, toolIds)))
          .orderBy(auditRecord.itemId, sql`${auditRecord.startedAt} desc`);
  const nameOf = new Map(names.map((row) => [row.toolId, row.name]));
  const totals =
    first?.total === 1
      ? { calls: first.calls, people: first.people, tools: first.tools, servers: first.servers }
      : { calls: 0, people: 0, tools: 0, servers: 0 };
  return {
    groups: rest.flatMap((row) =>
      row.serverId === null || row.firstCalledAt === null || row.lastCalledAt === null
        ? []
        : [
            {
              serverId: row.serverId,
              toolId: row.toolId,
              toolName: row.toolId === null ? null : (nameOf.get(row.toolId) ?? null),
              calls: row.calls,
              people: row.people,
              firstCalledAt: row.firstCalledAt,
              lastCalledAt: row.lastCalledAt,
            },
          ],
    ),
    totals,
  };
}
