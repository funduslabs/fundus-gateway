/** A tool a virtual server selects, with the mapping stored for it. */
export interface SelectedTool {
  /** `tol_…`. */
  readonly toolId: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** Its name at the server. */
  readonly name: string;
  /** The name clients see. */
  readonly exposedName: string;
}
