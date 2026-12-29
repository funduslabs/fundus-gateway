/** The day a request for tool-call totals names, with the digest that recognises its repeat. */
export interface IAskedDay {
  /** The day, UTC, as `YYYY-MM-DD`. */
  readonly day: string;
  /** The oldest day that may still be asked for; the stored answers of earlier ones are deleted. */
  readonly oldestDay: string;
  /** The digest of the tenant, the day and the named users. */
  readonly peopleDigest: string;
}
