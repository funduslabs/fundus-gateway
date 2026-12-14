import type { RequestOptions } from "@funduslabs/api-client";

/** Options of `gateway.create`. */
export interface CreateGatewayOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call. */
  readonly idempotencyKey?: string;
}
