import type { IResult } from "@fundusstack/core";
import type { ApiError, RequestOptions } from "@fundusstack/api-client";
import type { OverviewRange } from "./OverviewRange.ts";
import type { DenialsOverview, PendingOverview, StoppedOverview, UsageOverview } from "./Overviews.ts";

/** The aggregates of the console's overview: one per question card. */
export interface OverviewResource {
  /**
   * `GET /v1/overview/denials`: the denied calls of a time range per
   * reason, server and tool; `403` without `mcp-gateway.read_audit`, `400`
   * for a range longer than 92 days.
   */
  readonly denials: (
    range?: OverviewRange,
    options?: RequestOptions,
  ) => Promise<IResult<DenialsOverview, ApiError>>;
  /**
   * `GET /v1/overview/usage`: the calls of a time range per server and
   * virtual server; `403` without `mcp-gateway.read_audit`, `400` for a
   * range longer than 31 days.
   */
  readonly usage: (
    range?: OverviewRange,
    options?: RequestOptions,
  ) => Promise<IResult<UsageOverview, ApiError>>;
  /** `GET /v1/overview/pending`: the approval requests and re-identifications the caller may decide. */
  readonly pending: (options?: RequestOptions) => Promise<IResult<PendingOverview, ApiError>>;
  /** `GET /v1/overview/stopped`: the kill switches in effect and the blocked servers. */
  readonly stopped: (options?: RequestOptions) => Promise<IResult<StoppedOverview, ApiError>>;
}
