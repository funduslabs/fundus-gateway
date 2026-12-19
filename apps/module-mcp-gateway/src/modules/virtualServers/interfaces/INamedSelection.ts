/** A selected tool as the names preview shows it. */
export interface INamedSelection {
  /** The tool's id. */
  readonly toolId: string;
  /** The name clients see. */
  readonly exposedName: string;
  /** The name of its server. */
  readonly serverName: string;
}
