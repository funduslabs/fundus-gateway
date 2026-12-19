/** What a grant is on: a server, or a tool of it. */
export interface IGrantTarget {
  /** The server, or the server of the tool. */
  readonly serverId: string;
  /** The tool; `null` for a grant on the whole server. */
  readonly toolId: string | null;
}
