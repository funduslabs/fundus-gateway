import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IApiError, IRequestSettings } from "@fundusstack/platform-sdk/api";
import type { IWouldBeDenialsFilter } from "./IWouldBeDenialsFilter.ts";
import type { IWouldBeDenialsSummary } from "./IWouldBeDenialsSummary.ts";

/** The pseudonymised audit log of the caller's tenant (`mcp-gateway.read_audit`). */
export interface IAuditResource {
  /**
   * `GET /v1/would-be-denials`: the tool calls observe mode let through
   * without `mcp_gateway/tool#call` in a time range, per tool or per
   * server, with the distinct callers and the totals; `403` without
   * `mcp-gateway.read_audit`, `400` for a range longer than 92 days.
   */
  readonly wouldBeDenials: (
    filter?: IWouldBeDenialsFilter,
    options?: IRequestSettings,
  ) => Promise<IResult<IWouldBeDenialsSummary, IApiError>>;
}
