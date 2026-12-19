/**
 * A tool the catalog shows: selected for a virtual server, still stored
 * with the same server, and that server `approved`.
 */
export interface ICatalogToolRow {
  /** The virtual server that selected it. */
  readonly virtualServerId: string;
  /** UUIDv7. */
  readonly toolId: string;
  /** The tool's name at its server. */
  readonly name: string;
  /** The name clients of the virtual server see. */
  readonly exposedName: string;
  /** The title, description and annotation title of the approved definition, which a change awaiting approval does not replace. */
  readonly definition: Record<string, unknown>;
  /** `approved`, or `changed` while a changed definition awaits approval. */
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
  /** Whether the server is in observe mode in PostgreSQL. */
  readonly isServerObserved: boolean;
  /** Whether PostgreSQL holds the tool as stopped by a kill switch, on its own or with its server; only explains a refusal. */
  readonly isStopped: boolean;
  /** Whether the server's last successful definition check is recent enough to serve its tools. */
  readonly isServing: boolean;
  /** Whether the tool matches the search; `true` without one. */
  readonly isMatching: boolean;
}
