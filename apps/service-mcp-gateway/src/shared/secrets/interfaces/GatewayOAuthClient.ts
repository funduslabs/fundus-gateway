import type { IError, IResult } from "@fundusstack/core";
import type { OAuthConnectionClient } from "@fundusstack/secrets";

/**
 * The `OAuthConnectionClient` of `@fundusstack/secrets` as the gateway uses
 * it: each method returns the value of its result and throws its error as
 * the gateway's `FundusError`.
 */
export type GatewayOAuthClient = {
  readonly [Method in keyof OAuthConnectionClient]: OAuthConnectionClient[Method] extends (
    ...input: infer Input
  ) => Promise<IResult<infer Value, IError>>
    ? (...input: Input) => Promise<Value>
    : OAuthConnectionClient[Method] extends (...input: infer Input) => IResult<infer Value, IError>
      ? (...input: Input) => Value
      : never;
};
