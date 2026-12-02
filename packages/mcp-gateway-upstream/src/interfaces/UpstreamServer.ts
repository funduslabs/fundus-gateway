import type { UpstreamLimits } from "./UpstreamLimits.ts";

/** An upstream MCP server as the client reaches it. */
export interface UpstreamServer {
  /** The MCP endpoint, Streamable HTTP; `https` unless the operator allows `http`. */
  readonly url: string;
  /**
   * Which requests may share pooled connections, such as the tenant id:
   * connections are never reused across scopes, so a connection-affine
   * proxy in front of the server cannot carry one tenant's state into
   * another's request.
   */
  readonly connectionScope: string;
  /** The server's own limits; each is capped at the operator's maximum, and missing ones are the defaults. */
  readonly limits?: Partial<UpstreamLimits>;
}
