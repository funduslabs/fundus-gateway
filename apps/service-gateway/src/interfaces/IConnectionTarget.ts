import type { IOAuthClientCredentials, IOAuthTarget } from "@fundusstack/server-sdk/secrets";

/** The target system of a server as the gateway found it. */
export interface IConnectionTarget {
  /** Its authorization server. */
  readonly target: IOAuthTarget;
  /** The gateway's client there. */
  readonly client: IOAuthClientCredentials;
  /** The callback URL of its authorizations. */
  readonly redirectUri: string;
}
