/** The `filter[…]` of `connections.list`; list values match any of them. */
export interface IConnectionFilter {
  /** Server ids. */
  readonly server?: readonly string[];
}
