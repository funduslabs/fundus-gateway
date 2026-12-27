import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IExchangeWithServerArgs } from "./IExchangeWithServerArgs.ts";
import type { ILegacySession } from "./ILegacySession.ts";
import type { IUpstreamError } from "./IUpstreamError.ts";
import type { IUpstreamOutcome } from "./IUpstreamOutcome.ts";

/** The sessions of the upstream client with legacy servers (`createLegacySessions`). */
export interface ILegacySessions {
  /** The session for the request's tenant, server and credential; opened with `initialize` when there is none. */
  open(args: IExchangeWithServerArgs): Promise<IResult<ILegacySession, IUpstreamError>>;
  /** Sends the request in the session; when the server forgot it, opens a new one and sends it again, once. */
  exchange(
    args: IExchangeWithServerArgs,
    session: ILegacySession,
  ): Promise<IResult<IUpstreamOutcome, IUpstreamError>>;
}
