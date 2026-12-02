import type { RequestOptions } from "@funduslabs/api-client";

/** Options of `permissions.grant`. */
export interface GrantPermissionOptions extends RequestOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and grants once. */
  readonly idempotencyKey?: string;
}
