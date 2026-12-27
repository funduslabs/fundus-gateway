import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/** The credential of a tool call: the headers that carry it upstream, and what rejects it. */
export interface IToolCredential {
  /** The headers sent upstream. */
  readonly headers: Readonly<Record<string, string>>;
  /** Marks a person's token as refused by the target, so it is renewed on the next call. */
  readonly rejected?: () => Promise<IResult<void, IRequestError>>;
}
