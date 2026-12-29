/** When the tool-call totals of a day are answered, and for whom. */
export const TOOL_CALL_TOTALS_RULES = {
  /** The fewest people who must have made calls: below it the day is withheld. */
  minPeople: 5,
  /**
   * The largest part of the calls, in percent, that may come from one person: above it the day is withheld. So the
   * others made at least a fifth, and the total is at least a quarter higher than the calls of any one person.
   */
  maxPercentOfOnePerson: 80,
  /** The most users one request may name. */
  maxUsers: 10_000,
  /** How many finished days back may be asked for, so that nobody works through the whole audit log. */
  maxDaysBack: 7,
} as const;
