import type { IAuditRecord } from "./IAuditRecord.ts";

/** The `filter[…]` of `auditRecords.list` and `exportRecords`; list values match any of them. */
export interface IAuditRecordFilter {
  /** Records started at or after this time (ISO 8601 with an offset). */
  readonly from?: string;
  /** Records started before this time (ISO 8601 with an offset). */
  readonly to?: string;
  /** Decisions. */
  readonly decision?: readonly IAuditRecord["decision"][];
  /** Reasons. */
  readonly reason?: readonly IAuditRecord["reason"][];
  /** Outcomes. */
  readonly outcome?: readonly NonNullable<IAuditRecord["outcome"]>[];
  /** Virtual server ids. */
  readonly virtualServer?: readonly string[];
  /** Server ids. */
  readonly server?: readonly string[];
  /** Tool ids. */
  readonly tool?: readonly string[];
  /** Pseudonyms `psn_…` or service account ids `sac_…`. */
  readonly principal?: readonly string[];
  /** Client labels: `Client 1`, `Client 2`, …, and `Console`. */
  readonly client?: readonly string[];
}
