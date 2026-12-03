import type { AuditCount } from "./AuditCount.ts";
import type { AuditReason } from "./AuditReason.ts";

/** The denied calls of a time range (ADR 0031 §2): the totals and the counts per reason, server and tool. */
export interface DenialCounts {
  /** Over all denied calls; `tools` and `servers` count the distinct ones named by a record. */
  readonly totals: AuditCount & { readonly tools: number; readonly servers: number };
  /** Per reason of ADR 0003 §1, most calls first. */
  readonly byReason: readonly (AuditCount & { readonly reason: AuditReason })[];
  /** Per server, most calls first, at most the `limit` asked for. */
  readonly byServer: readonly (AuditCount & { readonly serverId: string })[];
  /** Per tool, most calls first, at most the `limit` asked for. */
  readonly byTool: readonly (AuditCount & { readonly serverId: string; readonly toolId: string })[];
}
