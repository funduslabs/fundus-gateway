import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `connections.create`. */
export interface CreateConnectionAuthorizationOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call. */
  readonly idempotencyKey?: string;
}
