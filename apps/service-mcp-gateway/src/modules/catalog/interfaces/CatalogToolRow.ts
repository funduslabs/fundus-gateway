/**
 * A tool the catalog shows: selected for a virtual server, still stored
 * with the same server, and that server `approved` (ADR 0014 §2).
 */
export interface CatalogToolRow {
  /** The virtual server that selected it. */
  readonly virtualServerId: string;
  /** `tol_…`. */
  readonly toolId: string;
  /** The tool's name at its server. */
  readonly name: string;
  /** The name clients of the virtual server see. */
  readonly exposedName: string;
  /** The title, description and annotation title of the approved definition, which a change awaiting approval does not replace. */
  readonly definition: Record<string, unknown>;
  /** `approved`, or `changed` while a changed definition awaits approval (ADR 0013 §2). */
  readonly status: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** The server's display name. */
  readonly serverName: string;
  /** The server's description; empty when none was given. */
  readonly serverDescription: string;
  /** How the target system is reached; `oauth_per_person` needs a personal connection. */
  readonly credentialMode: string;
  /** The catalog template the server was registered from; `null` without one. */
  readonly templateId: string | null;
  /** Whether the server is in observe mode in PostgreSQL (ADR 0026 §2). */
  readonly serverObserved: boolean;
  /** Whether PostgreSQL holds the tool as stopped by a kill switch, on its own or with its server; only explains a refusal. */
  readonly stopped: boolean;
  /** Whether the server's last successful definition check is recent enough to serve its tools (ADR 0002 §4.4). */
  readonly serving: boolean;
  /** Whether the tool matches the search; `true` without one. */
  readonly matches: boolean;
}
