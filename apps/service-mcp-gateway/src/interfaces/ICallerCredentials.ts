import type { PlatformTransport, ReceiverOptions } from "@fundusstack/platform-sdk";
import type { ICaller } from "./ICaller.ts";

/** The JWTs the gateway calls the platform with for the caller of a request (`createCallerCredentials`). */
export interface ICallerCredentials {
  /**
   * The transport of a call for `caller` to the receiver of `options`
   * (`platform` by default): a JWT from the token exchange, never the received one.
   */
  readonly transportOf: (caller: ICaller, options?: ReceiverOptions) => PlatformTransport;
}
