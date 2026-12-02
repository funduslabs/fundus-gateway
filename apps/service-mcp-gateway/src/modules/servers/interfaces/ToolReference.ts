/** A stored tool with the status of its server, as another module selects it by id. */
export interface ToolReference {
  /** `tol_…`. */
  readonly toolId: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** The tool's name at the server. */
  readonly name: string;
  /** The stored exposed name (ADR 0002 §3.3). */
  readonly exposedName: string;
  /** The server's status; only an `approved` server is available (ADR 0009). */
  readonly serverStatus: string;
}
