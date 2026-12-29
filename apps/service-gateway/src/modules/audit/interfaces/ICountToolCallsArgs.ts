/** Whose tool calls are counted, and of which day. */
export interface ICountToolCallsArgs {
  /** The day, UTC, as `YYYY-MM-DD`. */
  readonly day: string;
  /** The pseudonyms of the people to count. */
  readonly pseudonyms: readonly string[];
}
