import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `permissions.create`. */
export interface ICreatePermissionArgs extends IRequestSettings {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and grants once. */
  readonly idempotencyKey?: string;
}
