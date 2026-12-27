import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IApiError, IRequestSettings } from "@fundusstack/platform-sdk/api";
import type { IOverviewRange } from "./IOverviewRange.ts";
import type { IDenialsOverview } from "./IDenialsOverview.ts";
import type { IPendingOverview } from "./IPendingOverview.ts";
import type { IStoppedOverview } from "./IStoppedOverview.ts";
import type { IUsageOverview } from "./IUsageOverview.ts";

/** The aggregates of the console's overview: one per question card. */
export interface IOverviewResource {
  /**
   * `GET /v1/overview/denials`: the denied calls of a time range per
   * reason, server and tool; `403` without `mcp-gateway.read_audit`, `400`
   * for a range longer than 92 days.
   */
  readonly denials: (
    range?: IOverviewRange,
    options?: IRequestSettings,
  ) => Promise<IResult<IDenialsOverview, IApiError>>;
  /**
   * `GET /v1/overview/usage`: the calls of a time range per server and
   * virtual server; `403` without `mcp-gateway.read_audit`, `400` for a
   * range longer than 31 days.
   */
  readonly usage: (
    range?: IOverviewRange,
    options?: IRequestSettings,
  ) => Promise<IResult<IUsageOverview, IApiError>>;
  /** `GET /v1/overview/pending`: the approval requests and re-identifications the caller may decide. */
  readonly pending: (options?: IRequestSettings) => Promise<IResult<IPendingOverview, IApiError>>;
  /** `GET /v1/overview/stopped`: the kill switches in effect and the blocked servers. */
  readonly stopped: (options?: IRequestSettings) => Promise<IResult<IStoppedOverview, IApiError>>;
}
