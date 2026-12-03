import type { StubClient } from "./StubClient.ts";
import type { StubTokenRequest } from "./StubTokenRequest.ts";

/** A running stub OAuth authorization server (`startStubAuthorizationServer`). */
export interface StubAuthorizationServer {
  /** Its issuer, `http://127.0.0.1:<port>`; its metadata is at the root. */
  readonly issuer: string;
  /** Every request of the token endpoint, in order. */
  readonly tokenRequests: readonly StubTokenRequest[];
  /** The clients it knows: pre-registered and registered. */
  registeredClients(): readonly StubClient[];
  /** Every access and refresh token it issued, in order. */
  issuedTokens(): readonly string[];
  /** The person of each token revoked at `/revoke`, in order; a revoked refresh token ends its grant's access tokens. */
  revokedSubjects(): readonly string[];
  /** Registers a client beforehand, e.g. once the redirect URI is known. */
  addClient(client: StubClient): void;
  /** Whether an access token was issued by it and neither expired nor revoked. */
  acceptsToken(token: string): boolean;
  /** The person an access token was issued for (`X-Stub-Subject` at `/authorize`). */
  subjectOf(token: string): string | undefined;
  /** Whether `/authorize` consents (the default) or declines with `access_denied`. */
  setDecision(decision: "approve" | "deny"): void;
  /** Expires every access token issued so far; refresh tokens keep working. */
  expireAccessTokens(): void;
  /** Ends every grant: refresh tokens answer `invalid_grant`, access tokens are expired. */
  endGrants(): void;
  /** Ends the grants of one person (`X-Stub-Subject`) only, as `endGrants` does. */
  endGrantsOf(subject: string): void;
  /** Stops the server. */
  close(): Promise<void>;
}
