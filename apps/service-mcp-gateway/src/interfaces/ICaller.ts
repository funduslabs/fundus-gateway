import type { ICallerPrincipal } from "./ICallerPrincipal.ts";

/** Who calls the gateway, only from the verified platform JWT (`callerOf`). */
export interface ICaller {
  /** The tenant of the request. */
  readonly tenantId: string;
  /** The person or service account the call is for. */
  readonly principal: ICallerPrincipal;
  /** The OAuth client that calls for a person, such as an MCP client; absent for the platform's own session client. */
  readonly actingClientId?: string;
  /** Whether the person calls with their browser session, so from the console. */
  readonly isConsoleSession: boolean;
  /**
   * The received platform JWT, only ever the `subject_token` of a token
   * exchange (`CallerCredentials`); it is sent to no other service.
   */
  readonly token: string;
  /** When the received JWT expires (`exp`), in milliseconds since the epoch. */
  readonly tokenExpiresAt: number;
  /**
   * What the received JWT says about the caller: tenant, `sub`, `act`,
   * `client_id` and `scope`. Two JWTs with the same identity are exchanged
   * for the same token.
   */
  readonly identity: string;
}
