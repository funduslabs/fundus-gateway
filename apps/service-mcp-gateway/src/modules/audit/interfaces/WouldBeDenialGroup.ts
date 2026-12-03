/** The would-be denials of one tool, or of one server with all its tools, in a time range (ADR 0026 §3). */
export interface WouldBeDenialGroup {
  /** The server. */
  readonly serverId: string;
  /** The tool; `null` when counted by server. */
  readonly toolId: string | null;
  /** The tool's name at its server as last recorded; `null` when counted by server. */
  readonly toolName: string | null;
  /** Calls admitted in observe mode that enforcement would have refused. */
  readonly calls: number;
  /** Distinct callers: pseudonyms and service accounts. */
  readonly people: number;
  /** The first such call in the range. */
  readonly firstCalledAt: Date;
  /** The last such call in the range. */
  readonly lastCalledAt: Date;
}
