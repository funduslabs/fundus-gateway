import type { StubAuthorizationServer } from "./StubAuthorizationServer.ts";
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
  /**
   * An authorization server whose access tokens every MCP request may carry
   * instead (or besides `requiredToken`); its Protected Resource Metadata
   * names it, with the scope `read`.
   */
  readonly authorizationServer?: StubAuthorizationServer;
  /**
   * The one way to its Protected Resource Metadata: only the well-known path, with a challenge that does not name
   * it, or only the challenge, which names another path. By default the challenge names the well-known path.
   */
  readonly metadataAt?: "well-known" | "challenge";
  /** Wait this long before answering each `tools/list` page, e.g. to change something while a discovery runs. */
  readonly listDelayMs?: number;
  /** A JSON-RPC error `tools/list` answers with instead of the tools. */
  readonly listError?: { readonly code: number; readonly message: string };
  /** The address it listens on; `127.0.0.1` by default, `0.0.0.0` in a container other containers call. */
  readonly host?: string;
  /** The port it listens on; any free one by default. */
  readonly port?: number;
  /** The origin its URLs name, where its clients reach it; `http://<host>:<port>` by default. */
  readonly origin?: string;
  /** Speak a legacy version with an `initialize` handshake instead of MCP 2026-07-28. */
  readonly legacy?: StubLegacy;
}
