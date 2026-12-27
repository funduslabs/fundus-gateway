import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `killSwitches.create`. */
export interface ICreateKillSwitchArgs extends IRequestSettings {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and triggers once. */
  readonly idempotencyKey?: string;
}
