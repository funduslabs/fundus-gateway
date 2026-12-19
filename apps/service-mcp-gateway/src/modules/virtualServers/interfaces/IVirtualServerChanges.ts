/** The attributes of a virtual server row an update changes. */
export interface IVirtualServerChanges {
  /** The new name; left out, the name stays. */
  readonly name?: string;
  /** The new description; left out, the description stays. */
  readonly description?: string;
}
