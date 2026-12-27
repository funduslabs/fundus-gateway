import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `gateway.create`. */
export interface ICreateGatewayArgs extends IRequestSettings {
  /** `Idempotency-Key` of the request, so a retry answers like the first call. */
  readonly idempotencyKey?: string;
}
