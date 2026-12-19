import type { StubClient } from "../stubs/servers/interfaces/StubClient.ts";
import type { StubTokenRequest } from "../stubs/servers/interfaces/StubTokenRequest.ts";

/** A stub OAuth authorization server in the stub container (`StubContainer.startAuthorizationServer`). */
export interface AuthorizationServerStub {
  /** Its id in the stub container, by which a stub MCP server names it. */
  readonly id: number;
  /** Its issuer, `http://127.0.0.1:<port>`, where the gateway containers reach it. */
  readonly issuer: string;
  /** Every request of the token endpoint so far, in order. */
  tokenRequests(): Promise<readonly StubTokenRequest[]>;
  /** The clients it knows: pre-registered and registered. */
  registeredClients(): Promise<readonly StubClient[]>;
  /** Every access and refresh token it issued, in order. */
  issuedTokens(): Promise<readonly string[]>;
  /** The person of each token revoked at `/revoke`, in order. */
  revokedSubjects(): Promise<readonly string[]>;
  /** Registers a client beforehand, e.g. once the redirect URI is known. */
  addClient(client: StubClient): Promise<void>;
  /** The person an access token was issued for. */
  subjectOf(token: string): Promise<string | undefined>;
  /** Whether `/authorize` consents (the default) or declines with `access_denied`. */
  setDecision(decision: "approve" | "deny"): Promise<void>;
  /** Expires every access token issued so far; refresh tokens keep working. */
  expireAccessTokens(): Promise<void>;
  /** Ends every grant, or those of one person. */
  endGrants(subject?: string): Promise<void>;
  /** Stops the server. */
  close(): Promise<void>;
}
