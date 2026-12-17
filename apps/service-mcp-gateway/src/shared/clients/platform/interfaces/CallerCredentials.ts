import type { PlatformTransport } from "@fundusstack/platform-sdk";
import type { Caller } from "../../../interfaces/Caller.ts";

/** The JWTs the gateway calls the platform with for the caller of a request (`createCallerCredentials`). */
export interface CallerCredentials {
  /** The transport of a call for `caller`: a JWT from the token exchange, never the received one. */
  readonly transportOf: (caller: Caller) => PlatformTransport;
}
