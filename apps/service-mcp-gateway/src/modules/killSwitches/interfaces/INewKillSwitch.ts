import type { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/** What `insertKillSwitch` writes; the tenant is the transaction's, and a new kill switch is active. */
export type INewKillSwitch = Omit<
  typeof killSwitchesSwitch.$inferInsert,
  | "tenantId"
  | "triggeredAt"
  | "releaseReason"
  | "releasedByType"
  | "releasedById"
  | "releasedAt"
  | "releaseAppliedAt"
>;
