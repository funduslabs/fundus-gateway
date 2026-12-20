import type { IRequestSettings } from "@fundusstack/api-client";

/** Options of `virtualServers.create`. */
export interface ICreateVirtualServerArgs extends IRequestSettings {
  /** `Idempotency-Key` of the request, so a retry answers like the first call and creates once. */
  readonly idempotencyKey?: string;
}
