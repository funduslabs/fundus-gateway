import type { UpstreamLimits } from "./UpstreamLimits.ts";

/** An upstream MCP server as the client reaches it. */
export interface UpstreamServer {
  /** The MCP endpoint, Streamable HTTP; `https` unless the operator allows `http`. */
  readonly url: string;
  /** The server's own limits; each is capped at the operator's maximum, and missing ones are the defaults. */
  readonly limits?: Partial<UpstreamLimits>;
}
