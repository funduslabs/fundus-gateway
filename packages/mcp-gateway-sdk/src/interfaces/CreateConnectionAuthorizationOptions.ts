import type { RequestOptions } from "@funduslabs/api-client";

/** Options of `connections.create`. */
export interface CreateConnectionAuthorizationOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call. */
  readonly idempotencyKey?: string;
}
