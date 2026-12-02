/** Input of every list: its filter, sort order and page size. */
export interface ListInput<TFilter extends object> {
  /** `filter[…]` parameters; list values match any of them. */
  readonly filter?: TFilter;
  /** `sort`: comma-separated fields, `-` for descending. */
  readonly sort?: string;
  /** Items per request, 1 to 200; default the gateway's (50). */
  readonly pageSize?: number;
}
