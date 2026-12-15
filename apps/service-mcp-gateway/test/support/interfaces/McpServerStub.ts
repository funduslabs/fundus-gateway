import type { StubRequest, StubTool } from "@fundusstack/mcp-gateway-upstream/testing";

/** A stub MCP server in the stub container (`StubContainer.startMcpServer`). */
export interface McpServerStub {
  /** The MCP endpoint, `http://127.0.0.1:<port>/mcp`, where the gateway containers reach it. */
  readonly url: string;
  /** Every MCP request received so far, in order. */
  requests(): Promise<readonly StubRequest[]>;
  /** How many requests the client closed before the answer was complete. */
  closedEarly(): Promise<number>;
  /** Replaces the tools, for changed definitions. */
  setTools(tools: readonly StubTool[]): Promise<void>;
  /** Stops the server. */
  close(): Promise<void>;
}
