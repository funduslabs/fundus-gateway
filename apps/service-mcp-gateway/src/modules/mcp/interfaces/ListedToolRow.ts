/**
 * A selected tool of a virtual server that `tools/list` may list: still
 * stored with the server it was selected from, the tool `approved` and
 * its server `approved` (ADR 0012 §4, ADR 0013 §2).
 */
export interface ListedToolRow {
  /** The name clients of the virtual server see. */
  readonly exposedName: string;
  /** The pinned definition, as an approver approved it. */
  readonly definition: Record<string, unknown>;
  /** The tool's server. */
  readonly serverId: string;
  /** The server's prefix, which clients see in the exposed names. */
  readonly serverPrefix: string;
  /** The server's display name. */
  readonly serverName: string;
  /** Whether the server's last successful definition check is recent enough to serve its tools (ADR 0002 §4.4). */
  readonly serving: boolean;
}
