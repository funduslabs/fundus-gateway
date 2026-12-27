import type { StubLegacy } from "./StubLegacy.ts";
import type { StubRequest } from "./StubRequest.ts";
import type { StubTool } from "./StubTool.ts";

/** A running stub MCP server (`startStubMcpServer`). */
export interface StubMcpServer {
  /** The MCP endpoint, `http://127.0.0.1:<port>/mcp`. */
  readonly url: string;
  /** Its Protected Resource Metadata, named in the `401` challenge. */
  readonly resourceMetadataUrl: string;
  /** Every MCP request received, in order. */
  readonly requests: readonly StubRequest[];
  /** How many requests the client closed before the answer was complete. */
  closedEarly(): number;
  /** Replaces the tools, for changed definitions. */
  setTools(tools: readonly StubTool[]): void;
  /** Answers the next `count` MCP requests (all by default) with a redirect; without one, stops redirecting. */
  setRedirect(redirect?: {
    readonly status: number;
    readonly location: string;
    readonly count?: number;
  }): void;
  /** Forgets every session of a legacy stub, as a restarted server would. */
  endSessions(): void;
  /** Speaks a legacy version from now on, or MCP 2026-07-28 without one, as a server replaced at its URL would. */
  setLegacy(legacy?: StubLegacy): void;
  /** Stops the server. */
  close(): Promise<void>;
}
