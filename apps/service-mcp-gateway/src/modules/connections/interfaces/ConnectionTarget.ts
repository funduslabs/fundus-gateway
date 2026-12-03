import type { OAuthClientCredentials, OAuthTarget } from "@funduslabs/secrets";

/** The target system of a server as the gateway found it (ADR 0025 §2). */
export interface ConnectionTarget {
  /** Its authorization server. */
  readonly target: OAuthTarget;
  /** The gateway's client there. */
  readonly client: OAuthClientCredentials;
  /** The callback URL of its authorizations. */
  readonly redirectUri: string;
}
