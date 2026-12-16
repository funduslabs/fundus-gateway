import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `virtualServers.create`. */
export interface CreateVirtualServerOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and creates once. */
  readonly idempotencyKey?: string;
}
