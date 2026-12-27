/** A session with a legacy server, opened by `initialize`. */
export interface ILegacySession {
  /** The version the server chose of `LEGACY_PROTOCOL_VERSIONS`. */
  readonly protocolVersion: string;
  /** The server's `Mcp-Session-Id`; none when it keeps no sessions. */
  readonly sessionId?: string;
}
