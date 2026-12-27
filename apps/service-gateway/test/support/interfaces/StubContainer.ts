import type { StubAuthorizationServerInput } from "../stubs/servers/interfaces/StubAuthorizationServerInput.ts";
import type { StubMcpServerInput } from "../stubs/servers/interfaces/StubMcpServerInput.ts";
import type { StubWayOutCall } from "../stubs/servers/interfaces/StubWayOutCall.ts";
import type { AuthorizationServerStub } from "./AuthorizationServerStub.ts";
import type { McpServerStub } from "./McpServerStub.ts";

/** The container of the stub servers of one Cucumber process (`startStubContainer`). */
export interface StubContainer {
  /** Starts a stub MCP server; it accepts the tokens of `authorizationServer` when given. */
  startMcpServer(
    input: Omit<StubMcpServerInput, "authorizationServer" | "host" | "port" | "origin"> & {
      readonly authorizationServer?: AuthorizationServerStub;
    },
  ): Promise<McpServerStub>;
  /** Starts a stub OAuth authorization server. */
  startAuthorizationServer(
    input?: Omit<StubAuthorizationServerInput, "host" | "port" | "origin">,
  ): Promise<AuthorizationServerStub>;
  /**
   * Sends a `GET` to a URL of a stub server from inside the container, where
   * `127.0.0.1:<port>` reaches it, without following a redirect: for a
   * person's browser at the authorization server.
   */
  get(url: string, headers: Readonly<Record<string, string>>): Promise<{ status: number; location?: string }>;
  /** Every call the stub way out received so far, in order. */
  wayOutCalls(): Promise<readonly StubWayOutCall[]>;
  /** Forgets the calls of the stub way out, at the start of a scenario. */
  clearWayOutCalls(): Promise<void>;
  /** Stops the container. */
  stop(): Promise<void>;
}
