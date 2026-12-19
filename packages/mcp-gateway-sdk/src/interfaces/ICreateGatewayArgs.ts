import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `gateway.create`. */
export interface ICreateGatewayArgs extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call. */
  readonly idempotencyKey?: string;
}
