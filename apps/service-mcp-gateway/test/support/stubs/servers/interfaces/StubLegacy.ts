/** How a stub MCP server speaks a legacy version (`StubMcpServerInput.legacy`). */
export interface StubLegacy {
  /** The one version it speaks and answers `initialize` with; `2025-06-18` by default. */
  readonly protocolVersion?: string;
  /** Whether it keeps sessions: `Mcp-Session-Id` from `initialize` on every later request. True by default. */
  readonly sessions?: boolean;
}
