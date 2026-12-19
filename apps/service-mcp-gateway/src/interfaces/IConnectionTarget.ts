import type { OAuthClientCredentials, OAuthTarget } from "@fundusstack/secrets";

/** The target system of a server as the gateway found it. */
export interface IConnectionTarget {
  /** Its authorization server. */
  readonly target: OAuthTarget;
  /** The gateway's client there. */
  readonly client: OAuthClientCredentials;
  /** The callback URL of its authorizations. */
  readonly redirectUri: string;
}
