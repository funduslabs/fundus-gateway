import type { IAuditCount } from "./IAuditCount.ts";

/** The calls of one group with how many were denied and how many observe mode let through. */
type IUsageCount = IAuditCount & {
  /** Calls denied. */
  readonly denied: number;
  /** Calls admitted by observe mode only: would-be denials. */
  readonly observed: number;
};

/** The calls of a time range: the totals and the counts per server and virtual server. */
export interface IUsageCounts {
  /** Over all calls; `servers` and `virtualServers` count the distinct ones. */
  readonly totals: IUsageCount & { readonly servers: number; readonly virtualServers: number };
  /** Per server, most calls first, at most the `limit` asked for. */
  readonly byServer: readonly (IUsageCount & { readonly serverId: string })[];
  /** Per virtual server, most calls first, at most the `limit` asked for. */
  readonly byVirtualServer: readonly (IUsageCount & { readonly virtualServerId: string })[];
}
