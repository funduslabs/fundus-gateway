import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `servers.create`. */
export interface CreateServerOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and registers once. */
  readonly idempotencyKey?: string;
}
