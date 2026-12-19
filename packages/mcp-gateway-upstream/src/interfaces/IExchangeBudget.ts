/** What one list may still read across all its pages, and what it has read. */
export interface IExchangeBudget {
  /** Bytes still allowed, decoded. */
  readonly remaining: number;
  /** Bytes read so far, added to by every page. */
  readonly used: { bytes: number };
}
