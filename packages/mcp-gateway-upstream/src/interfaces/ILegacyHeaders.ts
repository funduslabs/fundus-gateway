/** The protocol headers of a request to a legacy server (`LEGACY_PROTOCOL_VERSIONS`). */
export interface ILegacyHeaders {
  /** The negotiated version (`MCP-Protocol-Version`); none on `initialize`. */
  readonly protocolVersion?: string;
  /** The server's session (`Mcp-Session-Id`); none before `initialize` or for a server without sessions. */
  readonly sessionId?: string;
}
