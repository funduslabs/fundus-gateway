import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `connections.create`. */
export interface ICreateConnectionAuthorizationArgs extends IRequestSettings {
  /** `Idempotency-Key` of the request, so a retry answers like the first call. */
  readonly idempotencyKey?: string;
}
