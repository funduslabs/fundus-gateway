import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "../../../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../../../interfaces/IUpstreamOutcome.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/** The upstream server's answer to a forwarded call, once its credential was released. */
export interface IUpstreamToolAnswer {
  /** The upstream client's outcome or error; an error when the request threw or the credential could not be released. */
  readonly answered: IResult<IResult<IUpstreamOutcome, IUpstreamError>, IRequestError>;
  /** How long the upstream server took, the release of the credential included, in milliseconds. */
  readonly upstreamDurationMs: number;
}
