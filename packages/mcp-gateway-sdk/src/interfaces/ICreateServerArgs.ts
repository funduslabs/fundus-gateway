import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `servers.create`. */
export interface ICreateServerArgs extends IRequestSettings {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and registers once. */
  readonly idempotencyKey?: string;
}
