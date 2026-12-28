/** How a stub MCP server speaks a legacy version (`StubMcpServerInput.legacy`). */
export interface StubLegacy {
  /** The one version it speaks and answers `initialize` with; `2025-06-18` by default. */
  readonly protocolVersion?: string;
  /** Whether it keeps sessions: `Mcp-Session-Id` from `initialize` on every later request. True by default. */
  readonly sessions?: boolean;
  /** Wait this long before answering `initialize`, so that concurrent requests meet a session that is being opened. */
  readonly initializeDelayMs?: number;
  /**
   * Answer a request sent as MCP 2026-07-28 with this HTTP status and `-32022`, listing the one version it speaks,
   * as a server does that knows the error but not the version; without it, `400` "Missing session ID" as the
   * reference SDKs do.
   */
  readonly refusesModernWith?: number;
}
