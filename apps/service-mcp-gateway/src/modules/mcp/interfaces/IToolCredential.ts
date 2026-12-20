import type { IResult } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";

/** The credential of a tool call: the headers that carry it upstream, and what ends or rejects it. */
export interface IToolCredential {
  /** The headers sent upstream. */
  readonly headers: Readonly<Record<string, string>>;
  /** Ends a dynamic secret's lease; does nothing for other credentials. */
  readonly release: () => Promise<void>;
  /** Marks a person's token as refused by the target, so it is renewed on the next call. */
  readonly rejected?: () => Promise<IResult<void, IRequestError>>;
}
