import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IApiError, IRequestSettings } from "@fundusstack/platform-sdk/api";
import type { ICountToolCallsArgs } from "./ICountToolCallsArgs.ts";
import type { IToolCallTotals } from "./IToolCallTotals.ts";
import type { IWouldBeDenialsFilter } from "./IWouldBeDenialsFilter.ts";
import type { IWouldBeDenialsSummary } from "./IWouldBeDenialsSummary.ts";

/** The pseudonymised audit log of the caller's tenant (`gateway.read_audit`). */
export interface IAuditResource {
  /**
   * `GET /v1/would-be-denials`: the tool calls observe mode let through
   * without `gateway/tool#call` in a time range, per tool or per
   * server, with the distinct callers and the totals; `403` without
   * `gateway.read_audit`, `400` for a range longer than 92 days.
   */
  readonly wouldBeDenials: (
    filter?: IWouldBeDenialsFilter,
    options?: IRequestSettings,
  ) => Promise<IResult<IWouldBeDenialsSummary, IApiError>>;
  /**
   * `POST /v1/gateways/{id}/count-tool-calls`: how many tool calls the named users made
   * on a finished day, by result. A day is counted once: any other users
   * get no totals for it. Only for a service of the installation; `403`
   * for everybody else.
   */
  readonly countToolCalls: (
    args: ICountToolCallsArgs,
    options?: IRequestSettings,
  ) => Promise<IResult<IToolCallTotals, IApiError>>;
}
