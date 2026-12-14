import type { RequestOptions } from "@funduslabs/api-client";

/** Options of `killSwitches.create`. */
export interface CreateKillSwitchOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and triggers once. */
  readonly idempotencyKey?: string;
}
