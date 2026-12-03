/**
 * A selected tool of a virtual server that `tools/list` may list: still
 * stored with the server it was selected from, the tool `approved` and
 * its server `approved` (ADR 0012 §4, ADR 0013 §2), neither stopped by a
 * kill switch (ADR 0023).
 */
export interface ListedToolRow {
  /** `tol_…`. */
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
  /** Whether the server is in observe mode in PostgreSQL (ADR 0026 §2). */
  readonly serverObserved: boolean;
  /**
   * How long the server's last successful definition check still vouches
   * for its definitions (ADR 0002 §4.4), in milliseconds; `0` once it no
   * longer does, or when it was never checked.
   */
  readonly servingForMs: number;
}
