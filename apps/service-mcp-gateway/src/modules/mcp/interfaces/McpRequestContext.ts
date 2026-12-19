import type { VirtualServerResource } from "../../virtualServers/interfaces/VirtualServerResource.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import type { JsonRpcId } from "../../../interfaces/JsonRpcId.ts";

/**
 * The context of one MCP request after the protocol checks, which method
 * handlers get: the request context with the caller (tenant and principal)
 * of the product JWT, the virtual server it addresses, the MCP client and
 * what the request declared in `_meta`. Authorisation and audit read who
 * and through which client from here only.
 */
export interface McpRequestContext extends RequestContext {
  /** The virtual server of the path, of the caller's tenant. */
  readonly virtualServer: VirtualServerResource;
  /** The JSON-RPC request. */
  readonly message: {
    readonly id: JsonRpcId;
    readonly method: string;
    readonly params: Readonly<Record<string, unknown>>;
  };
  /** The MCP client: the OAuth application of the JWT's `act` claim, and what the client says it is. */
  readonly client: {
    /** The platform's OAuth application acting for the principal; absent for a personal or service account token. */
    readonly applicationId?: string;
    /** `_meta["io.modelcontextprotocol/clientInfo"]`, as the client declared it; not verified. */
    readonly info?: Readonly<Record<string, unknown>>;
    /** `_meta["io.modelcontextprotocol/clientCapabilities"]`: what may be relayed to it. */
    readonly capabilities: Readonly<Record<string, unknown>>;
  };
  /** The request's protocol version. */
  readonly protocolVersion: string;
  /** The `Mcp-Param-*` headers, by lower-case name after the prefix (`McpHeaders.params`). */
  readonly paramHeaders: Readonly<Record<string, string | null>>;
  /** Size of the request body, for the audit record. */
  readonly requestBytes: number;
}
