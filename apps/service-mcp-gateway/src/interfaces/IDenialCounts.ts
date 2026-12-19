import type { IAuditCount } from "./IAuditCount.ts";
import type { IAuditReason } from "./IAuditReason.ts";

/** The denied calls of a time range: the totals and the counts per reason, server and tool. */
export interface IDenialCounts {
  /** Over all denied calls; `tools` and `servers` count the distinct ones named by a record. */
  readonly totals: IAuditCount & { readonly tools: number; readonly servers: number };
  /** Per audit reason, most calls first. */
  readonly byReason: readonly (IAuditCount & { readonly reason: IAuditReason })[];
  /** Per server, most calls first, at most the `limit` asked for. */
  readonly byServer: readonly (IAuditCount & { readonly serverId: string })[];
  /** Per tool, most calls first, at most the `limit` asked for. */
  readonly byTool: readonly (IAuditCount & { readonly serverId: string; readonly toolId: string })[];
}
