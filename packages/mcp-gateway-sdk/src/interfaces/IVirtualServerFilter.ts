/** The `filter[…]` of `virtualServers.list`. */
export interface IVirtualServerFilter {
  /** Text in the name, slug or description, ignoring case. */
  readonly search?: string;
}
