/**
 * A selected tool of a virtual server that `tools/list` may list: still
 * stored with the server it was selected from, the tool `approved` and
 * its server `approved`, neither stopped by a
 * kill switch.
 */
export interface IListedToolRow {
  /** UUIDv7. */
  readonly toolId: string;
  /** The name clients of the virtual server see. */
  readonly exposedName: string;
  /** The pinned definition, read only for the tools of a page; `null` otherwise. */
  readonly definition: Record<string, unknown> | null;
  /** Bytes of the pinned definition as JSON, to fill a page. */
  readonly definitionBytes: number;
  /** The tool's server. */
  readonly serverId: string;
  /** The server's prefix, which clients see in the exposed names. */
  readonly serverPrefix: string;
  /** The server's display name. */
  readonly serverName: string;
  /** Whether the server is in observe mode in PostgreSQL. */
  readonly isServerObserved: boolean;
  /**
   * How long the server's last successful definition check still vouches
   * for its definitions, in milliseconds; `0` once it no
   * longer does, or when it was never checked.
   */
  readonly servingForMs: number;
}
