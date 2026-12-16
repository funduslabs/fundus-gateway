import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `killSwitches.create`. */
export interface CreateKillSwitchOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and triggers once. */
  readonly idempotencyKey?: string;
}
