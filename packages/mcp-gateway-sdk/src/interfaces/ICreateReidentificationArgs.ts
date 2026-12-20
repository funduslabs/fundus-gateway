import type { IRequestSettings } from "@fundusstack/api-client";

/** Options of `reidentifications.create`. */
export interface ICreateReidentificationArgs extends IRequestSettings {
  /** `Idempotency-Key` of the request, so a retry after a lost answer replays it instead of `409` `reidentification_open`. */
  readonly idempotencyKey?: string;
}
