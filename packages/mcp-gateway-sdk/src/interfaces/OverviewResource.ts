import type { RequestOptions } from "@funduslabs/api-client";
import type { OverviewRange } from "./OverviewRange.ts";
import type { DenialsOverview, PendingOverview, StoppedOverview, UsageOverview } from "./Overviews.ts";

/** The aggregates of the console's overview: one per question card (ADR 0031). */
export interface OverviewResource {
  /**
   * `GET /v1/overview/denials`: the denied calls of a time range per
   * reason, server and tool; `403` without `mcp_gateway.read_audit`, `400`
   * for a range longer than 92 days.
   */
  readonly denials: (range?: OverviewRange, options?: RequestOptions) => Promise<DenialsOverview>;
  /**
   * `GET /v1/overview/usage`: the calls of a time range per server and
   * virtual server; `403` without `mcp_gateway.read_audit`, `400` for a
   * range longer than 31 days.
   */
  readonly usage: (range?: OverviewRange, options?: RequestOptions) => Promise<UsageOverview>;
  /** `GET /v1/overview/pending`: the approval requests and re-identifications the caller may decide. */
  readonly pending: (options?: RequestOptions) => Promise<PendingOverview>;
  /** `GET /v1/overview/stopped`: the kill switches in effect and the blocked servers. */
  readonly stopped: (options?: RequestOptions) => Promise<StoppedOverview>;
}
