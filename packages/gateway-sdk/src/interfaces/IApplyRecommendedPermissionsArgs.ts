import type { IServerWrite } from "./IServerWrite.ts";

/** Options of `servers.applyRecommendedPermissions`. */
export interface IApplyRecommendedPermissionsArgs extends IServerWrite {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and grants once. */
  readonly idempotencyKey?: string;
}
