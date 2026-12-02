/** What one list may still read across all its pages, and what it has read. */
export interface ExchangeBudget {
  /** Bytes still allowed, counted as received and as decoded. */
  readonly remaining: { readonly received: number; readonly decoded: number };
  /** Bytes read so far, added to by every page. */
  readonly used: { received: number; decoded: number };
}
