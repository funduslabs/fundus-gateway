import type { IUpstreamLimits } from "./IUpstreamLimits.ts";

/** An upstream MCP server as the client reaches it. */
export interface IUpstreamServer {
  /** The MCP endpoint, Streamable HTTP; `https` unless the operator allows `http`. */
  readonly url: string;
  /**
   * The tenant the server belongs to: the way out authenticates the call
   * for it and presents its client certificate when the server asks for one.
   */
  readonly tenantId: string;
  /** The server's own limits; each is capped at the operator's maximum, and missing ones are the defaults. */
  readonly limits?: Partial<IUpstreamLimits>;
}
