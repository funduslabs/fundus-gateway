import type { AuditCount } from "./AuditCount.ts";

/** The calls of one group with how many were denied and how many observe mode let through. */
type UsageCount = AuditCount & {
  /** Calls denied. */
  readonly denied: number;
  /** Calls admitted by observe mode only: would-be denials (ADR 0026). */
  readonly observed: number;
};

/** The calls of a time range (ADR 0031 §3): the totals and the counts per server and virtual server. */
export interface UsageCounts {
  /** Over all calls; `servers` and `virtualServers` count the distinct ones. */
  readonly totals: UsageCount & { readonly servers: number; readonly virtualServers: number };
  /** Per server, most calls first, at most the `limit` asked for. */
  readonly byServer: readonly (UsageCount & { readonly serverId: string })[];
  /** Per virtual server, most calls first, at most the `limit` asked for. */
  readonly byVirtualServer: readonly (UsageCount & { readonly virtualServerId: string })[];
}
