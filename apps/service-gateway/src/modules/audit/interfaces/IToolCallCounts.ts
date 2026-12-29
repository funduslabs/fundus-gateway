/** The tool calls of some people on one day, with what decides whether the totals may be answered. */
export interface IToolCallCounts {
  /** The calls that succeeded. */
  readonly successful: number;
  /** The calls that neither succeeded nor were blocked. */
  readonly failed: number;
  /** The calls a rule or a person refused. */
  readonly blocked: number;
  /** How many of the people made calls; never part of an answer. */
  readonly people: number;
  /** The calls of the person with the most; never part of an answer. */
  readonly mostOfOnePerson: number;
}
