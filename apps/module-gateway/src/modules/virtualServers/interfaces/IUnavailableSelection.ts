/** A tool the virtual server selects although it can no longer be selected anew. */
export interface IUnavailableSelection {
  /** The tool's id. */
  readonly toolId: string;
  /** The tool's name on its server. */
  readonly name: string;
  /** The name clients see. */
  readonly exposedName: string;
  /** Why clients do not see it, already translated. */
  readonly reason: string;
}
