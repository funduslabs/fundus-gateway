/** The `filter[…]` of `catalog.list`. */
export interface ICatalogFilter {
  /** Text in the names and descriptions of a virtual server or of its tools, ignoring case. */
  readonly search?: string;
  /** `"true"` keeps the tools the caller can use now, `"false"` those they cannot. */
  readonly isUsable?: "true" | "false";
}
