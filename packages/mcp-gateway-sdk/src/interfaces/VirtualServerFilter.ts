/** The `filter[…]` of `virtualServers.list`. */
export interface VirtualServerFilter {
  /** Text in the name, slug or description, ignoring case. */
  readonly search?: string;
}
