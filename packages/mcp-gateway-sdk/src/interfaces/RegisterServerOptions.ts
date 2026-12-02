import type { RequestOptions } from "@funduslabs/api-client";

/** Options of `servers.register`. */
export interface RegisterServerOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and registers once. */
  readonly idempotencyKey?: string;
}
