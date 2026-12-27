import type { StubLegacy } from "../stubs/servers/interfaces/StubLegacy.ts";
import type { StubRequest } from "../stubs/servers/interfaces/StubRequest.ts";
import type { StubTool } from "../stubs/servers/interfaces/StubTool.ts";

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
  /** Answers the next `count` MCP requests with a redirect. */
  redirect(redirect: {
    readonly status: number;
    readonly location: string;
    readonly count: number;
  }): Promise<void>;
  /** Forgets every session of a legacy stub, as a restarted server would. */
  endSessions(): Promise<void>;
  /** Speaks a legacy version from now on, or MCP 2026-07-28 without one, as a server replaced at its URL would. */
  setLegacy(legacy?: StubLegacy): Promise<void>;
  /** Stops the server. */
  close(): Promise<void>;
}
