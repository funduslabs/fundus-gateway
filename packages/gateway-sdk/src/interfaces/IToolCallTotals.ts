/** The tool calls of a day by result. */
export interface IToolCallTotals {
  /** The counted day, UTC, as `YYYY-MM-DD`. */
  readonly date: string;
  /** The calls by result, or `null` when the day has no totals to answer; the reason is not given. */
  readonly totals: {
    /** The calls that succeeded. */
    readonly successful: number;
    /** The calls that neither succeeded nor were blocked. */
    readonly failed: number;
    /** The calls a rule or a person refused. */
    readonly blocked: number;
  } | null;
}
