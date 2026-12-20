import type { IResult } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { IPersonalCredential } from "./IPersonalCredential.ts";

/** A person's credential with `rejected`, which marks the token expired after the target refused it. */
export type IRejectableCredential = IPersonalCredential & {
  /** Marks the sent access token expired, so the next request renews it. */
  readonly rejected?: () => Promise<IResult<void, IRequestError>>;
};
