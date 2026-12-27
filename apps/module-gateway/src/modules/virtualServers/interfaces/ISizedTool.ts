/** A tool clients see, with how much of the tool list it takes. */
export interface ISizedTool {
  /** The id of the tool. */
  readonly toolId: string;
  /** The name clients see. */
  readonly exposedName: string;
  /** The id of its server. */
  readonly serverId: string;
  /** The name of its server. */
  readonly serverName: string;
  /** The length of its description in characters. */
  readonly descriptionLength: number;
  /** The estimated size of its whole definition in tokens. */
  readonly tokens: number;
}
