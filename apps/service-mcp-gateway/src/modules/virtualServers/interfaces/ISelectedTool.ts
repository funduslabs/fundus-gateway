/** A tool a virtual server selects, with the mapping stored for it. */
export interface ISelectedTool {
  /** UUIDv7. */
  readonly toolId: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** Its name at the server. */
  readonly name: string;
  /** The name clients see. */
  readonly exposedName: string;
}
