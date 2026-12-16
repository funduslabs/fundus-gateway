import type { CallerPrincipal } from "./CallerPrincipal.ts";

/** Who calls the gateway, only from the verified platform JWT (`callerOf`). */
export interface Caller {
  /** The tenant of the request. */
  readonly tenantId: string;
  /** The person or service account the call is for. */
  readonly principal: CallerPrincipal;
  /** The OAuth client that calls for a person, such as an MCP client; absent for the platform's own session client. */
  readonly actingClientId?: string;
  /** The received platform JWT, which the gateway forwards to the platform until FUN-185. */
  readonly token: string;
}
