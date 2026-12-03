/** A person's connection as "My connections" lists it: never its tokens. */
export interface ConnectionListRow {
  /** `mcn_…`. */
  readonly id: string;
  /** The server whose target system it reaches. */
  readonly serverId: string;
  /** The server's name. */
  readonly serverName: string;
  /** When the person connected. */
  readonly createdAt: Date;
  /** When the gateway last sent its access token, to the minute. */
  readonly lastUsedAt: Date | null;
  /** The scopes granted, when the target said. */
  readonly scopes: string[] | null;
  /** Whether a call would use it now (ADR 0025 §5); otherwise the person has to connect again. */
  readonly usable: boolean;
}
