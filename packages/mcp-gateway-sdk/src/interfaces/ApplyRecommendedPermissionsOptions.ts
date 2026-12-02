import type { ServerWriteOptions } from "./ServerWriteOptions.ts";

/** Options of `servers.applyRecommendedPermissions`. */
export interface ApplyRecommendedPermissionsOptions extends ServerWriteOptions {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and grants once. */
  readonly idempotencyKey?: string;
}
