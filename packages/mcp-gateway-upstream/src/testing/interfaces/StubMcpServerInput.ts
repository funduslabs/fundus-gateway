import type { StubTool } from "./StubTool.ts";

/** Input of `startStubMcpServer`. */
export interface StubMcpServerInput {
  /** The tools; none by default. */
  readonly tools?: readonly StubTool[];
  /** Tools per `tools/list` page; all on one page by default. */
  readonly pageSize?: number;
  /** A bearer token every MCP request must carry; without it the stub answers `401` with Protected Resource Metadata. */
  readonly requiredToken?: string;
  /** Wait this long before answering each `tools/list` page, e.g. to change something while a discovery runs. */
  readonly listDelayMs?: number;
  /** A JSON-RPC error `tools/list` answers with instead of the tools. */
  readonly listError?: { readonly code: number; readonly message: string };
}
