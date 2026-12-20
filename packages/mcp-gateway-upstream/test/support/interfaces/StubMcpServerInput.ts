import type { StubLegacy } from "./StubLegacy.ts";
import type { StubTool } from "./StubTool.ts";

/** Input of `startStubMcpServer`. */
export interface StubMcpServerInput {
  /** The tools; none by default. */
  readonly tools?: readonly StubTool[];
  /** Tools per `tools/list` page; all on one page by default. */
  readonly pageSize?: number;
  /** A bearer token every MCP request must carry; without it the stub answers `401` with Protected Resource Metadata. */
  readonly requiredToken?: string;
  /** Wait this long before answering each `tools/list` page. */
  readonly listDelayMs?: number;
  /** A JSON-RPC error `tools/list` answers with instead of the tools. */
  readonly listError?: { readonly code: number; readonly message: string };
  /** Speak a legacy version with an `initialize` handshake instead of MCP 2026-07-28. */
  readonly legacy?: StubLegacy;
}
