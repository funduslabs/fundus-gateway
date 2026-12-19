import type { WOULD_BE_DENIAL_GROUPINGS } from "../constants/WOULD_BE_DENIAL_GROUPINGS.ts";

/** What `countWouldBeDenials` needs: the time range, the servers, the grouping and the most groups. */
export interface ICountWouldBeDenialsArgs {
  /** The start of the range, inclusive. */
  readonly from: Date;
  /** The end of the range, exclusive. */
  readonly to: Date;
  /** The server IDs to keep; none keeps all. */
  readonly serverIds: readonly string[];
  /** Group by tool or by server. */
  readonly groupBy: (typeof WOULD_BE_DENIAL_GROUPINGS)[number];
  /** The most groups. */
  readonly limit: number;
}
